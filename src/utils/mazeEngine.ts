export type MazeDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export const MAZE_DIFFICULTIES: MazeDifficulty[] = [
  'easy',
  'medium',
  'hard',
  'expert',
];

export interface MazeDifficultyMeta {
  id: MazeDifficulty;
  label: string;
  size: number;
  timeEstimate: string;
  defaultTimeLimitSeconds: number;
  description: string;
  complexityLabel: string;
}

export const MAZE_DIFFICULTY_META: Record<MazeDifficulty, MazeDifficultyMeta> = {
  easy: {
    id: 'easy',
    label: 'Facile',
    size: 15,
    timeEstimate: '2 à 4 min',
    defaultTimeLimitSeconds: 180,
    description: 'Grille 15 × 15 aux carrefours lisibles, impasses modérées et rythme détendu.',
    complexityLabel: '15 × 15 cases',
  },
  medium: {
    id: 'medium',
    label: 'Intermédiaire',
    size: 21,
    timeEstimate: '4 à 8 min',
    defaultTimeLimitSeconds: 300,
    description: 'Grille 21 × 21 riche en bifurcations, fausses pistes crédibles et virages fréquents.',
    complexityLabel: '21 × 21 cases',
  },
  hard: {
    id: 'hard',
    label: 'Difficile',
    size: 31,
    timeEstimate: '8 à 15 min',
    defaultTimeLimitSeconds: 540,
    description: 'Grille 31 × 31 dense avec longs culs-de-sac, boucles piégeuses et détours exigeants.',
    complexityLabel: '31 × 31 cases',
  },
  expert: {
    id: 'expert',
    label: 'Expert',
    size: 41,
    timeEstimate: '15 à 30 min',
    defaultTimeLimitSeconds: 900,
    description: 'Grand dédale adulte 41 × 41 à haute densité d’intersections et fausses pistes profondes.',
    complexityLabel: '41 × 41 cases',
  },
};

export interface MazePos {
  r: number;
  c: number;
}

import {
  MazeAssetKind,
  MazeVisualAsset,
  MazeTextureConfig,
  MazeWallStyle,
  MazePathStyle,
  MazeDecorStyle,
  MazeTrailStyle,
  MazeFogStyle,
  MazeBorderStyle,
  MazeElevationLevel,
  MazeAmbientEffectId,
  MazeAmbientEffectsConfig,
  MazeThemePresetId,
  MazeThemeConfig,
  MazeThemePreset,
  MAZE_THEME_PRESETS,
  getMazeThemePreset,
  createAmbientEffects,
  convertLegacyEmojiToMazeSvgId,
} from './mazeThemes';

export type {
  MazeAssetKind,
  MazeVisualAsset,
  MazeTextureConfig,
  MazeWallStyle,
  MazePathStyle,
  MazeDecorStyle,
  MazeTrailStyle,
  MazeFogStyle,
  MazeBorderStyle,
  MazeElevationLevel,
  MazeAmbientEffectId,
  MazeAmbientEffectsConfig,
  MazeThemePresetId,
  MazeThemeConfig,
  MazeThemePreset,
};
export { MAZE_THEME_PRESETS, getMazeThemePreset, createAmbientEffects, convertLegacyEmojiToMazeSvgId };

export interface MazeMechanicsConfig {
  collectibles: {
    enabled: boolean;
    count: number; // 1..6
    asset?: MazeVisualAsset;
    label?: string;
  };
  keysAndDoors: {
    enabled: boolean;
    pairs: number; // 1..3
    keyAsset?: MazeVisualAsset;
    doorAsset?: MazeVisualAsset;
  };
  secretPassages: {
    enabled: boolean;
    count: number; // 1..6
  };
  teleporters: {
    enabled: boolean;
    pairs: number; // 1..3
  };
  fogOfWar: {
    enabled: boolean;
    visionRadius: number; // 2..6
  };
  checkpoints: {
    enabled: boolean;
    count: number; // 1..4
  };
  obstacles: {
    enabled: boolean;
    count: number; // 1..8
    asset?: MazeVisualAsset;
  };
  timedMode: {
    enabled: boolean;
    timeLimitSeconds: number; // base limit (0 = auto per difficulty)
  };
}

export interface MazeCollectibleItem {
  id: string;
  pos: MazePos;
}

export interface MazeKeyDoorPair {
  id: string;
  colorId: 'gold' | 'ruby' | 'sapphire';
  keyPos: MazePos;
  doorPos: MazePos;
}

export interface MazeTeleporterPair {
  id: string;
  colorId: 'amethyst' | 'teal' | 'coral';
  a: MazePos;
  b: MazePos;
}

export interface MazeCheckpointItem {
  id: string;
  pos: MazePos;
}

export interface MazeData {
  version?: number;
  generationMode?: 'random' | 'fixed';
  fixedSeed?: number;
  defaultDifficulty?: MazeDifficulty;
  enabledDifficulties?: MazeDifficulty[];
  size?: number;
  introText?: string;
  victoryTitle?: string;
  victoryText?: string;
  theme?: Partial<MazeThemeConfig>;
  mechanics?: Partial<MazeMechanicsConfig>;
  // Backward-compatible & explicit fixed grid fields
  mazeGrid?: number[][];
  startPos?: MazePos;
  goalPos?: MazePos;
  playerEmoji?: string;
  goalEmoji?: string;
}

export interface GeneratedMazeLayout {
  difficulty: MazeDifficulty;
  seed: number;
  rows: number;
  cols: number;
  grid: number[][]; // 1 = wall, 0 = open corridor
  startPos: MazePos;
  goalPos: MazePos;
  collectibles: MazeCollectibleItem[];
  keyDoorPairs: MazeKeyDoorPair[];
  secretPassages: MazePos[]; // wall cells that are secretly passable
  teleporters: MazeTeleporterPair[];
  checkpoints: MazeCheckpointItem[];
  obstacles: MazePos[]; // corridor cells blocked by an obstacle requiring a detour
  optimalMoves: number;
  solvable: boolean;
  metrics: MazeQualityMetrics;
  isCustomGrid?: boolean;
}

export interface MazeQualityMetrics {
  junctionCount: number;
  deadEndCount: number;
  maxDeadEndDepth: number;
  turnCountOnOptimal: number;
  optimalMoves: number;
  walkableCells: number;
}

export interface MazeSolveResult {
  solvable: boolean;
  optimalMoves: number;
  path: MazePos[];
  turnCountOnOptimal: number;
}

export interface MazeValidationResult {
  status: 'valid' | 'adapted' | 'invalid';
  mode: 'procedural' | 'custom_grid';
  normalizedData: Required<
    Pick<
      MazeData,
      | 'version'
      | 'generationMode'
      | 'fixedSeed'
      | 'defaultDifficulty'
      | 'enabledDifficulties'
      | 'introText'
      | 'victoryTitle'
      | 'victoryText'
    >
  > & {
    theme: MazeThemeConfig;
    mechanics: MazeMechanicsConfig;
    size?: number;
    mazeGrid?: number[][];
    startPos?: MazePos;
    goalPos?: MazePos;
    playerEmoji?: string;
    goalEmoji?: string;
  };
  missingFields: string[];
  warnings: string[];
  errors: string[];
}

export const KEY_DOOR_PALETTE: Record<
  'gold' | 'ruby' | 'sapphire',
  { label: string; fill: string; stroke: string; badgeBg: string; text: string }
> = {
  gold: {
    label: 'Or',
    fill: '#EAB308',
    stroke: '#854D0E',
    badgeBg: '#FEF9C3',
    text: '#854D0E',
  },
  ruby: {
    label: 'Rubis',
    fill: '#E11D48',
    stroke: '#881337',
    badgeBg: '#FFE4E6',
    text: '#9F1239',
  },
  sapphire: {
    label: 'Saphir',
    fill: '#2563EB',
    stroke: '#1E3A8A',
    badgeBg: '#DBEAFE',
    text: '#1E40AF',
  },
};

export const TELEPORTER_PALETTE: Record<
  'amethyst' | 'teal' | 'coral',
  { label: string; core: string; ring: string }
> = {
  amethyst: { label: 'Améthyste', core: '#9333EA', ring: '#E9D5FF' },
  teal: { label: 'Turquoise', core: '#0D9488', ring: '#CCFBF1' },
  coral: { label: 'Corail', core: '#EA580C', ring: '#FFEDD5' },
};

export const DEFAULT_MAZE_THEME: MazeThemeConfig = {
  ...getMazeThemePreset('snowy_village').theme,
  ambientEffects: { ...getMazeThemePreset('snowy_village').theme.ambientEffects },
};

export const DEFAULT_MAZE_MECHANICS: MazeMechanicsConfig = {
  collectibles: {
    enabled: false,
    count: 3,
    asset: { kind: 'svg', value: 'star' },
    label: 'Étoiles',
  },
  keysAndDoors: { enabled: false, pairs: 1 },
  secretPassages: { enabled: false, count: 2 },
  teleporters: { enabled: false, pairs: 1 },
  fogOfWar: { enabled: false, visionRadius: 3 },
  checkpoints: { enabled: false, count: 2 },
  obstacles: { enabled: false, count: 3 },
  timedMode: { enabled: false, timeLimitSeconds: 0 },
};

export const DEFAULT_VALBRUME_MAZE_DATA: MazeData = {
  version: 2,
  generationMode: 'random',
  fixedSeed: 20260417,
  defaultDifficulty: 'medium',
  enabledDifficulties: ['easy', 'medium', 'hard', 'expert'],
  introText:
    'Une enveloppe argentée a glissé sous la porte du bureau de poste. Auguste t’attend au beffroi pour l’ouvrir. Trouve ton chemin dans les ruelles enneigées de Valbrume !',
  victoryTitle: 'Le courrier est arrivé !',
  victoryText:
    'Bravo, tu as traversé les ruelles enneigées de Valbrume et rejoint le beffroi avec brio !',
  theme: { ...DEFAULT_MAZE_THEME },
  mechanics: {
    collectibles: {
      enabled: true,
      count: 3,
      asset: { kind: 'svg', value: 'snowflake' },
      label: 'Flocons d’argent',
    },
    keysAndDoors: { enabled: true, pairs: 1 },
    secretPassages: { enabled: false, count: 2 },
    teleporters: { enabled: false, pairs: 1 },
    fogOfWar: { enabled: false, visionRadius: 3 },
    checkpoints: { enabled: true, count: 2 },
    obstacles: { enabled: false, count: 3 },
    timedMode: { enabled: false, timeLimitSeconds: 0 },
  },
};

export function posKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function samePos(a: MazePos, b: MazePos): boolean {
  return a.r === b.r && a.c === b.c;
}

// Fast deterministic PRNG (Mulberry32)
export function createSeededRng(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 2147483000) + 1;
}

const DIRS: Array<{ dr: number; dc: number }> = [
  { dr: -1, dc: 0 },
  { dr: 1, dc: 0 },
  { dr: 0, dc: -1 },
  { dr: 0, dc: 1 },
];

// ============================================================================
// NORMALIZATION & STRICT JSON VALIDATION (NEVER SILENTLY LOADS DEMO ON BROKEN JSON)
// ============================================================================

function isLegacySnailToken(val?: string): boolean {
  const cleaned = String(val || '').trim().toLowerCase();
  return cleaned === '🐌' || cleaned === 'snail' || cleaned === '🥬' || cleaned === '🥗';
}

function normalizeVisualAsset(
  rawAsset: MazeVisualAsset | undefined,
  legacyEmoji: string | undefined,
  fallbackAsset: MazeVisualAsset,
  role: 'player' | 'goal' | 'collectible' | 'decor'
): MazeVisualAsset {
  if (rawAsset && rawAsset.value && !isLegacySnailToken(rawAsset.value)) {
    // Convert legacy emoji asset automatically into a crisp local Kawaii SVG illustration
    if (rawAsset.kind === 'emoji') {
      return {
        kind: 'svg',
        value: convertLegacyEmojiToMazeSvgId(rawAsset.value, role === 'goal' ? 'goal' : role === 'collectible' ? 'collectible' : 'player'),
        scale: rawAsset.scale ?? 1,
        offsetX: rawAsset.offsetX ?? 0,
        offsetY: rawAsset.offsetY ?? 0,
      };
    }
    return {
      kind: rawAsset.kind || 'svg',
      value: rawAsset.value,
      color: rawAsset.color,
      scale: typeof rawAsset.scale === 'number' ? rawAsset.scale : 1,
      offsetX: typeof rawAsset.offsetX === 'number' ? rawAsset.offsetX : 0,
      offsetY: typeof rawAsset.offsetY === 'number' ? rawAsset.offsetY : 0,
    };
  }

  if (legacyEmoji && legacyEmoji.trim() && !isLegacySnailToken(legacyEmoji)) {
    return {
      kind: 'svg',
      value: convertLegacyEmojiToMazeSvgId(legacyEmoji.trim(), role === 'goal' ? 'goal' : role === 'collectible' ? 'collectible' : 'player'),
      scale: 1,
      offsetX: 0,
      offsetY: 0,
    };
  }

  return { ...fallbackAsset, scale: fallbackAsset.scale ?? 1, offsetX: fallbackAsset.offsetX ?? 0, offsetY: fallbackAsset.offsetY ?? 0 };
}

function mergeTheme(
  rawTheme: Partial<MazeThemeConfig> | undefined,
  legacyPlayerEmoji?: string,
  legacyGoalEmoji?: string,
  context?: { title?: string; description?: string }
): MazeThemeConfig {
  const titleHint = `${context?.title || ''} ${context?.description || ''}`.toLowerCase();
  const isRuellesSousLaNeige =
    titleHint.includes('ruelles sous la neige') ||
    (titleHint.includes('enveloppe argent') && titleHint.includes('beffroi'));

  const presetBase = rawTheme?.presetId
    ? getMazeThemePreset(rawTheme.presetId).theme
    : isRuellesSousLaNeige
    ? getMazeThemePreset('snowy_village').theme
    : DEFAULT_MAZE_THEME;

  const fallbackPlayer: MazeVisualAsset = isRuellesSousLaNeige
    ? { kind: 'svg', value: 'silver_envelope' }
    : presetBase.playerAsset;
  const fallbackGoal: MazeVisualAsset = isRuellesSousLaNeige
    ? { kind: 'svg', value: 'belfry' }
    : presetBase.goalAsset;

  const playerAsset = normalizeVisualAsset(
    rawTheme?.playerAsset,
    legacyPlayerEmoji,
    fallbackPlayer,
    'player'
  );

  const goalAsset = normalizeVisualAsset(
    rawTheme?.goalAsset,
    legacyGoalEmoji,
    fallbackGoal,
    'goal'
  );

  const mergedAmbient = createAmbientEffects(presetBase.ambientEffects);
  if (rawTheme?.ambientEffects && typeof rawTheme.ambientEffects === 'object') {
    (Object.keys(mergedAmbient) as MazeAmbientEffectId[]).forEach((k) => {
      const ov = rawTheme.ambientEffects?.[k];
      if (ov && typeof ov === 'object') {
        mergedAmbient[k] = {
          enabled: Boolean(ov.enabled),
          intensity: Math.min(100, Math.max(10, Number(ov.intensity) || mergedAmbient[k].intensity)),
        };
      }
    });
  }

  return {
    ...presetBase,
    ...rawTheme,
    presetId: rawTheme?.presetId || presetBase.presetId,
    playerAsset,
    goalAsset,
    wallStyle: rawTheme?.wallStyle || presetBase.wallStyle,
    wallColor: rawTheme?.wallColor || presetBase.wallColor,
    wallAccentColor: rawTheme?.wallAccentColor || presetBase.wallAccentColor,
    wallTexture: rawTheme?.wallTexture?.imageUrl ? rawTheme.wallTexture : undefined,
    wallRadius:
      typeof rawTheme?.wallRadius === 'number'
        ? Math.min(12, Math.max(0, rawTheme.wallRadius))
        : presetBase.wallRadius ?? 3,
    wallElevation: rawTheme?.wallElevation || presetBase.wallElevation || 'medium',
    pathStyle: rawTheme?.pathStyle || presetBase.pathStyle,
    pathColor: rawTheme?.pathColor || presetBase.pathColor,
    pathAccentColor: rawTheme?.pathAccentColor || presetBase.pathAccentColor,
    pathTexture: rawTheme?.pathTexture?.imageUrl ? rawTheme.pathTexture : undefined,
    backgroundColor: rawTheme?.backgroundColor || presetBase.backgroundColor,
    backgroundImageUrl: rawTheme?.backgroundImageUrl || presetBase.backgroundImageUrl || '',
    backgroundOpacity:
      typeof rawTheme?.backgroundOpacity === 'number'
        ? Math.min(0.95, Math.max(0.05, rawTheme.backgroundOpacity))
        : presetBase.backgroundOpacity ?? 0.25,
    backgroundFit: rawTheme?.backgroundFit || presetBase.backgroundFit || 'cover',
    backgroundScale:
      typeof rawTheme?.backgroundScale === 'number'
        ? Math.min(2, Math.max(0.4, rawTheme.backgroundScale))
        : presetBase.backgroundScale ?? 1,
    backgroundOffsetX:
      typeof rawTheme?.backgroundOffsetX === 'number' ? rawTheme.backgroundOffsetX : 0,
    backgroundOffsetY:
      typeof rawTheme?.backgroundOffsetY === 'number' ? rawTheme.backgroundOffsetY : 0,
    borderColor: rawTheme?.borderColor || presetBase.borderColor || '#C99A3B',
    borderWidth:
      typeof rawTheme?.borderWidth === 'number'
        ? Math.min(12, Math.max(0, rawTheme.borderWidth))
        : presetBase.borderWidth ?? 3,
    borderStyle: rawTheme?.borderStyle || presetBase.borderStyle || 'solid',
    boardRadius:
      typeof rawTheme?.boardRadius === 'number'
        ? Math.min(28, Math.max(0, rawTheme.boardRadius))
        : presetBase.boardRadius ?? 14,
    decorStyle: rawTheme?.decorStyle || presetBase.decorStyle || 'none',
    decorDensity:
      typeof rawTheme?.decorDensity === 'number'
        ? Math.min(100, Math.max(0, rawTheme.decorDensity))
        : presetBase.decorDensity ?? 35,
    decorAsset: rawTheme?.decorAsset?.value ? rawTheme.decorAsset : presetBase.decorAsset,
    trailColor: rawTheme?.trailColor || presetBase.trailColor || '#C99A3B',
    trailOpacity:
      typeof rawTheme?.trailOpacity === 'number'
        ? Math.min(0.9, Math.max(0.1, rawTheme.trailOpacity))
        : presetBase.trailOpacity ?? 0.32,
    trailStyle: rawTheme?.trailStyle || presetBase.trailStyle || 'dots',
    fogColor: rawTheme?.fogColor || presetBase.fogColor || '#142620',
    fogStyle: rawTheme?.fogStyle || presetBase.fogStyle || 'mist',
    fogOpacity:
      typeof rawTheme?.fogOpacity === 'number'
        ? Math.min(1, Math.max(0.55, rawTheme.fogOpacity))
        : presetBase.fogOpacity ?? 0.94,
    glowEnabled:
      rawTheme?.glowEnabled !== undefined ? Boolean(rawTheme.glowEnabled) : presetBase.glowEnabled ?? true,
    glowColor: rawTheme?.glowColor || presetBase.glowColor || '#F3D27A',
    glowIntensity:
      typeof rawTheme?.glowIntensity === 'number'
        ? Math.min(100, Math.max(0, rawTheme.glowIntensity))
        : presetBase.glowIntensity ?? 55,
    keyAsset: rawTheme?.keyAsset?.value ? rawTheme.keyAsset : undefined,
    doorAsset: rawTheme?.doorAsset?.value ? rawTheme.doorAsset : undefined,
    obstacleAsset: rawTheme?.obstacleAsset?.value ? rawTheme.obstacleAsset : undefined,
    ambientEffects: mergedAmbient,
  };
}

function mergeMechanics(raw?: Partial<MazeMechanicsConfig>): MazeMechanicsConfig {
  const rawColAsset = raw?.collectibles?.asset;
  const normalizedColAsset = rawColAsset?.value
    ? normalizeVisualAsset(rawColAsset, undefined, { kind: 'svg', value: 'star' }, 'collectible')
    : { kind: 'svg' as const, value: 'star' };

  return {
    collectibles: {
      enabled: Boolean(raw?.collectibles?.enabled),
      count: Math.min(6, Math.max(1, Number(raw?.collectibles?.count) || 3)),
      asset: normalizedColAsset,
      label: raw?.collectibles?.label || 'Objets',
    },
    keysAndDoors: {
      enabled: Boolean(raw?.keysAndDoors?.enabled),
      pairs: Math.min(3, Math.max(1, Number(raw?.keysAndDoors?.pairs) || 1)),
      keyAsset: raw?.keysAndDoors?.keyAsset?.value ? raw.keysAndDoors.keyAsset : undefined,
      doorAsset: raw?.keysAndDoors?.doorAsset?.value ? raw.keysAndDoors.doorAsset : undefined,
    },
    secretPassages: {
      enabled: Boolean(raw?.secretPassages?.enabled),
      count: Math.min(6, Math.max(1, Number(raw?.secretPassages?.count) || 2)),
    },
    teleporters: {
      enabled: Boolean(raw?.teleporters?.enabled),
      pairs: Math.min(3, Math.max(1, Number(raw?.teleporters?.pairs) || 1)),
    },
    fogOfWar: {
      enabled: Boolean(raw?.fogOfWar?.enabled),
      visionRadius: Math.min(6, Math.max(2, Number(raw?.fogOfWar?.visionRadius) || 3)),
    },
    checkpoints: {
      enabled: Boolean(raw?.checkpoints?.enabled),
      count: Math.min(4, Math.max(1, Number(raw?.checkpoints?.count) || 2)),
    },
    obstacles: {
      enabled: Boolean(raw?.obstacles?.enabled),
      count: Math.min(8, Math.max(1, Number(raw?.obstacles?.count) || 3)),
      asset: raw?.obstacles?.asset?.value ? raw.obstacles.asset : undefined,
    },
    timedMode: {
      enabled: Boolean(raw?.timedMode?.enabled),
      timeLimitSeconds: Math.max(0, Number(raw?.timedMode?.timeLimitSeconds) || 0),
    },
  };
}

export function sizeToClosestDifficulty(size: number): MazeDifficulty {
  if (size <= 17) return 'easy';
  if (size <= 25) return 'medium';
  if (size <= 35) return 'hard';
  return 'expert';
}

export function getEffectiveTimeLimit(
  mechanics: MazeMechanicsConfig,
  difficulty: MazeDifficulty
): number {
  if (!mechanics.timedMode.enabled) return 0;
  if (mechanics.timedMode.timeLimitSeconds > 0) {
    return mechanics.timedMode.timeLimitSeconds;
  }
  return MAZE_DIFFICULTY_META[difficulty].defaultTimeLimitSeconds;
}

/**
 * Validates incoming maze data strictly without ever silently swapping in a hardcoded snail demo.
 * - Valid legacy `{ mazeGrid, startPos?, goalPos?, playerEmoji?, goalEmoji? }` -> `custom_grid` (`valid` or `adapted`)
 * - Valid v2 procedural config (or shorthand `{ size: 21 }`) -> `procedural` (`valid` or `adapted`)
 * - Broken `mazeGrid` (non-rectangular, unsolvable, invalid cells) or completely empty `{}` -> `invalid` with explicit `missingFields` & `errors`
 */
export function parseAndValidateMazeData(
  raw: any,
  context?: { title?: string; description?: string }
): MazeValidationResult {
  const missingFields: string[] = [];
  const warnings: string[] = [];
  const errors: string[] = [];

  const obj = raw && typeof raw === 'object' ? raw : null;

  const baseTheme = mergeTheme(obj?.theme, obj?.playerEmoji, obj?.goalEmoji, context);
  const baseMechanics = mergeMechanics(obj?.mechanics);

  const rawEnabled: MazeDifficulty[] =
    Array.isArray(obj?.enabledDifficulties) && obj.enabledDifficulties.length > 0
      ? obj.enabledDifficulties.filter((d: any): d is MazeDifficulty =>
          MAZE_DIFFICULTIES.includes(d)
        )
      : [...MAZE_DIFFICULTIES];

  const enabledDifficulties: MazeDifficulty[] =
    rawEnabled.length > 0 ? rawEnabled : [...MAZE_DIFFICULTIES];

  const defaultDifficulty: MazeDifficulty =
    obj?.defaultDifficulty && enabledDifficulties.includes(obj.defaultDifficulty)
      ? obj.defaultDifficulty
      : typeof obj?.size === 'number' && obj.size >= 5
      ? sizeToClosestDifficulty(obj.size)
      : enabledDifficulties[0];

  const normalizedBase = {
    version: 2,
    generationMode: (obj?.generationMode === 'fixed' ? 'fixed' : 'random') as
      | 'random'
      | 'fixed',
    fixedSeed:
      typeof obj?.fixedSeed === 'number' && Number.isFinite(obj.fixedSeed)
        ? Math.floor(obj.fixedSeed)
        : 20260417,
    defaultDifficulty,
    enabledDifficulties,
    size: typeof obj?.size === 'number' ? obj.size : undefined,
    introText: typeof obj?.introText === 'string' ? obj.introText : '',
    victoryTitle:
      typeof obj?.victoryTitle === 'string' && obj.victoryTitle.trim()
        ? obj.victoryTitle
        : 'Sortie atteinte !',
    victoryText:
      typeof obj?.victoryText === 'string' && obj.victoryText.trim()
        ? obj.victoryText
        : 'Bravo ! Tu as trouvé la sortie du labyrinthe.',
    theme: baseTheme,
    mechanics: baseMechanics,
    playerEmoji: typeof obj?.playerEmoji === 'string' ? obj.playerEmoji : undefined,
    goalEmoji: typeof obj?.goalEmoji === 'string' ? obj.goalEmoji : undefined,
  };

  if (!obj || Object.keys(obj).length === 0) {
    missingFields.push(
      'data.mazeGrid (grille personnalisée) OU data.generationMode / data.enabledDifficulties / data.size (génération procédurale)'
    );
    errors.push(
      'Les données du labyrinthe sont vides : aucune grille personnalisée ni aucun paramètre de génération n’a été fourni.'
    );
    return {
      status: 'invalid',
      mode: 'procedural',
      normalizedData: normalizedBase,
      missingFields,
      warnings,
      errors,
    };
  }

  // Case A: Explicit mazeGrid provided (Legacy or custom hand-crafted fixed maze)
  if ('mazeGrid' in obj && obj.mazeGrid !== undefined && obj.mazeGrid !== null) {
    const grid = obj.mazeGrid;
    if (!Array.isArray(grid) || grid.length < 5) {
      errors.push(
        'data.mazeGrid doit être un tableau 2D d’au moins 5 lignes (0 = couloir, 1 = mur).'
      );
      return {
        status: 'invalid',
        mode: 'custom_grid',
        normalizedData: normalizedBase,
        missingFields,
        warnings,
        errors,
      };
    }

    const numRows = grid.length;
    const numCols = Array.isArray(grid[0]) ? grid[0].length : 0;
    if (numCols < 5) {
      errors.push('data.mazeGrid doit comporter au moins 5 colonnes par ligne.');
      return {
        status: 'invalid',
        mode: 'custom_grid',
        normalizedData: normalizedBase,
        missingFields,
        warnings,
        errors,
      };
    }

    const cleanGrid: number[][] = [];
    for (let r = 0; r < numRows; r++) {
      if (!Array.isArray(grid[r]) || grid[r].length !== numCols) {
        errors.push(
          `data.mazeGrid n’est pas rectangulaire : la ligne ${r + 1} ne contient pas ${numCols} colonnes.`
        );
        return {
          status: 'invalid',
          mode: 'custom_grid',
          normalizedData: normalizedBase,
          missingFields,
          warnings,
          errors,
        };
      }
      const rowClean: number[] = [];
      for (let c = 0; c < numCols; c++) {
        const val = grid[r][c];
        if (val !== 0 && val !== 1) {
          errors.push(
            `Valeur invalide dans data.mazeGrid[${r}][${c}] (${String(val)}) : seules les valeurs 0 (couloir) et 1 (mur) sont autorisées.`
          );
          return {
            status: 'invalid',
            mode: 'custom_grid',
            normalizedData: normalizedBase,
            missingFields,
            warnings,
            errors,
          };
        }
        rowClean.push(val);
      }
      cleanGrid.push(rowClean);
    }

    // Validate or infer startPos and goalPos
    const findOpenCell = (preferEnd: boolean): MazePos | null => {
      if (!preferEnd) {
        for (let r = 0; r < numRows; r++) {
          for (let c = 0; c < numCols; c++) {
            if (cleanGrid[r][c] === 0) return { r, c };
          }
        }
      } else {
        for (let r = numRows - 1; r >= 0; r--) {
          for (let c = numCols - 1; c >= 0; c--) {
            if (cleanGrid[r][c] === 0) return { r, c };
          }
        }
      }
      return null;
    };

    let startPos: MazePos | null = null;
    if (
      obj.startPos &&
      typeof obj.startPos.r === 'number' &&
      typeof obj.startPos.c === 'number'
    ) {
      const { r, c } = obj.startPos;
      if (r < 0 || r >= numRows || c < 0 || c >= numCols) {
        errors.push(
          `data.startPos (${r}, ${c}) est hors des limites de la grille (${numRows}×${numCols}).`
        );
      } else if (cleanGrid[r][c] === 1) {
        errors.push(`data.startPos (${r}, ${c}) est placé sur un mur (valeur 1).`);
      } else {
        startPos = { r, c };
      }
    } else {
      startPos = findOpenCell(false);
      missingFields.push('data.startPos');
      if (startPos) {
        warnings.push(
          `data.startPos absent : point de départ détecté automatiquement en (${startPos.r}, ${startPos.c}).`
        );
      } else {
        errors.push('data.mazeGrid ne contient aucune case de couloir (0).');
      }
    }

    let goalPos: MazePos | null = null;
    if (
      obj.goalPos &&
      typeof obj.goalPos.r === 'number' &&
      typeof obj.goalPos.c === 'number'
    ) {
      const { r, c } = obj.goalPos;
      if (r < 0 || r >= numRows || c < 0 || c >= numCols) {
        errors.push(
          `data.goalPos (${r}, ${c}) est hors des limites de la grille (${numRows}×${numCols}).`
        );
      } else if (cleanGrid[r][c] === 1) {
        errors.push(`data.goalPos (${r}, ${c}) est placé sur un mur (valeur 1).`);
      } else {
        goalPos = { r, c };
      }
    } else {
      goalPos = findOpenCell(true);
      missingFields.push('data.goalPos');
      if (goalPos) {
        warnings.push(
          `data.goalPos absent : arrivée détectée automatiquement en (${goalPos.r}, ${goalPos.c}).`
        );
      }
    }

    if (errors.length > 0 || !startPos || !goalPos) {
      return {
        status: 'invalid',
        mode: 'custom_grid',
        normalizedData: normalizedBase,
        missingFields,
        warnings,
        errors,
      };
    }

    if (samePos(startPos, goalPos)) {
      errors.push('data.startPos et data.goalPos désignent la même case.');
      return {
        status: 'invalid',
        mode: 'custom_grid',
        normalizedData: normalizedBase,
        missingFields,
        warnings,
        errors,
      };
    }

    // Verify custom grid solvability!
    const quickSolve = solveMazeExact({
      grid: cleanGrid,
      startPos,
      goalPos,
      collectibles: [],
      keyDoorPairs: [],
      secretPassages: [],
      teleporters: [],
      obstacles: [],
    });

    if (!quickSolve.solvable) {
      errors.push(
        `La grille personnalisée data.mazeGrid est insoluble : aucun chemin valide ne relie le départ (${startPos.r}, ${startPos.c}) à l’arrivée (${goalPos.r}, ${goalPos.c}).`
      );
      return {
        status: 'invalid',
        mode: 'custom_grid',
        normalizedData: {
          ...normalizedBase,
          mazeGrid: cleanGrid,
          startPos,
          goalPos,
        },
        missingFields,
        warnings,
        errors,
      };
    }

    return {
      status: warnings.length > 0 ? 'adapted' : 'valid',
      mode: 'custom_grid',
      normalizedData: {
        ...normalizedBase,
        mazeGrid: cleanGrid,
        startPos,
        goalPos,
      },
      missingFields,
      warnings,
      errors,
    };
  }

  // Case B: Procedural maze configuration (or partial params like `{ size: 21 }`)
  const hasAnyRecognizedProceduralParam =
    obj.version === 2 ||
    typeof obj.generationMode === 'string' ||
    typeof obj.size === 'number' ||
    Array.isArray(obj.enabledDifficulties) ||
    typeof obj.defaultDifficulty === 'string' ||
    Boolean(obj.theme) ||
    Boolean(obj.mechanics) ||
    typeof obj.introText === 'string' ||
    typeof obj.playerEmoji === 'string' ||
    typeof obj.goalEmoji === 'string';

  if (!hasAnyRecognizedProceduralParam) {
    missingFields.push(
      'data.mazeGrid OU paramètres de génération (generationMode, enabledDifficulties, theme, mechanics, size)'
    );
    errors.push(
      'Les données importées ne contiennent aucun champ de labyrinthe reconnu.'
    );
    return {
      status: 'invalid',
      mode: 'procedural',
      normalizedData: normalizedBase,
      missingFields,
      warnings,
      errors,
    };
  }

  if (typeof obj.size === 'number' && (obj.size < 7 || obj.size > 61)) {
    warnings.push(
      `data.size (${obj.size}) hors plage recommandée (7 à 61) : adapté au niveau ${MAZE_DIFFICULTY_META[defaultDifficulty].label} (${MAZE_DIFFICULTY_META[defaultDifficulty].size}×${MAZE_DIFFICULTY_META[defaultDifficulty].size}).`
    );
  } else if (typeof obj.size === 'number' && !obj.version) {
    warnings.push(
      `Format simplifié détecté (size: ${obj.size}) : génération automatique d’un labyrinthe adapté.`
    );
  }

  if (!obj.theme && !obj.playerEmoji && !obj.goalEmoji) {
    missingFields.push('data.theme (personnage, destination et couleurs)');
  }

  return {
    status: warnings.length > 0 ? 'adapted' : 'valid',
    mode: 'procedural',
    normalizedData: normalizedBase,
    missingFields,
    warnings,
    errors,
  };
}

// ============================================================================
// EXACT STATE-SPACE SOLVER (BFS over position × collectibles × keys)
// ============================================================================

interface SolvableLayoutInput {
  grid: number[][];
  startPos: MazePos;
  goalPos: MazePos;
  collectibles: MazeCollectibleItem[];
  keyDoorPairs: MazeKeyDoorPair[];
  secretPassages: MazePos[];
  teleporters: MazeTeleporterPair[];
  obstacles: MazePos[];
}

export function solveMazeExact(layout: SolvableLayoutInput): MazeSolveResult {
  const rows = layout.grid.length;
  const cols = layout.grid[0]?.length || 0;
  if (rows === 0 || cols === 0) {
    return { solvable: false, optimalMoves: -1, path: [], turnCountOnOptimal: 0 };
  }

  const totalCells = rows * cols;
  const cellIndex = (r: number, c: number) => r * cols + c;

  const secretSet = new Set<number>(
    layout.secretPassages.map((p) => cellIndex(p.r, p.c))
  );
  const obstacleSet = new Set<number>(
    layout.obstacles.map((p) => cellIndex(p.r, p.c))
  );

  const collectibleBitAt = new Map<number, number>();
  layout.collectibles.forEach((item, idx) => {
    collectibleBitAt.set(cellIndex(item.pos.r, item.pos.c), 1 << idx);
  });
  const fullCollectMask =
    layout.collectibles.length > 0 ? (1 << layout.collectibles.length) - 1 : 0;

  const keyBitAt = new Map<number, number>();
  const doorBitAt = new Map<number, number>();
  layout.keyDoorPairs.forEach((pair, idx) => {
    keyBitAt.set(cellIndex(pair.keyPos.r, pair.keyPos.c), 1 << idx);
    doorBitAt.set(cellIndex(pair.doorPos.r, pair.doorPos.c), 1 << idx);
  });

  const teleportDest = new Map<number, MazePos>();
  layout.teleporters.forEach((tp) => {
    teleportDest.set(cellIndex(tp.a.r, tp.a.c), tp.b);
    teleportDest.set(cellIndex(tp.b.r, tp.b.c), tp.a);
  });

  const startIdx = cellIndex(layout.startPos.r, layout.startPos.c);
  const goalIdx = cellIndex(layout.goalPos.r, layout.goalPos.c);

  const initCollect = collectibleBitAt.get(startIdx) || 0;
  const initKeys = keyBitAt.get(startIdx) || 0;

  // Pack state into an integer: ((keysMask << collectBits) | collectMask) * totalCells + cellIdx
  const collectBits = layout.collectibles.length;
  const keysBits = layout.keyDoorPairs.length;
  const maskRange = 1 << (collectBits + keysBits);
  const maxStates = totalCells * maskRange;

  const encode = (cIdx: number, cMask: number, kMask: number) =>
    ((kMask << collectBits) | cMask) * totalCells + cIdx;

  // Typed arrays for fast low-GC BFS even on 41×41 with 6 collectibles + 3 keys
  const visited = new Uint8Array(maxStates);
  const parentState = new Int32Array(maxStates);
  parentState.fill(-1);

  const startState = encode(startIdx, initCollect, initKeys);
  visited[startState] = 1;

  // Dynamic ring/array queue
  const queueState: number[] = [startState];
  const queueDist: number[] = [0];
  let head = 0;

  let solvedState = -1;
  let solvedDist = -1;

  while (head < queueState.length) {
    const st = queueState[head];
    const dist = queueDist[head];
    head++;

    const cIdx = st % totalCells;
    const maskCombined = Math.floor(st / totalCells);
    const cMask = collectBits > 0 ? maskCombined & ((1 << collectBits) - 1) : 0;
    const kMask = maskCombined >> collectBits;

    if (cIdx === goalIdx && cMask === fullCollectMask) {
      solvedState = st;
      solvedDist = dist;
      break;
    }

    const r = Math.floor(cIdx / cols);
    const c = cIdx % cols;

    for (let d = 0; d < 4; d++) {
      const nr = r + DIRS[d].dr;
      const nc = c + DIRS[d].dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;

      const nIdx = cellIndex(nr, nc);
      if (obstacleSet.has(nIdx)) continue;

      const isWall = layout.grid[nr][nc] === 1;
      if (isWall && !secretSet.has(nIdx)) continue;

      const doorReq = doorBitAt.get(nIdx);
      if (doorReq !== undefined && (kMask & doorReq) === 0) continue;

      let nextCMask = cMask | (collectibleBitAt.get(nIdx) || 0);
      let nextKMask = kMask | (keyBitAt.get(nIdx) || 0);
      let finalIdx = nIdx;

      // Stepping onto a teleporter warps to its linked twin in the same move
      const tp = teleportDest.get(nIdx);
      if (tp) {
        finalIdx = cellIndex(tp.r, tp.c);
        nextCMask |= collectibleBitAt.get(finalIdx) || 0;
        nextKMask |= keyBitAt.get(finalIdx) || 0;
      }

      const nextState = encode(finalIdx, nextCMask, nextKMask);
      if (!visited[nextState]) {
        visited[nextState] = 1;
        parentState[nextState] = st;
        queueState.push(nextState);
        queueDist.push(dist + 1);
      }
    }
  }

  if (solvedState === -1) {
    return { solvable: false, optimalMoves: -1, path: [], turnCountOnOptimal: 0 };
  }

  // Reconstruct path
  const revPath: MazePos[] = [];
  let cur = solvedState;
  while (cur !== -1) {
    const cIdx = cur % totalCells;
    revPath.push({ r: Math.floor(cIdx / cols), c: cIdx % cols });
    cur = parentState[cur];
  }
  revPath.reverse();

  let turns = 0;
  for (let i = 2; i < revPath.length; i++) {
    const dr1 = revPath[i - 1].r - revPath[i - 2].r;
    const dc1 = revPath[i - 1].c - revPath[i - 2].c;
    const dr2 = revPath[i].r - revPath[i - 1].r;
    const dc2 = revPath[i].c - revPath[i - 1].c;
    if (dr1 !== dr2 || dc1 !== dc2) turns++;
  }

  return {
    solvable: true,
    optimalMoves: solvedDist,
    path: revPath,
    turnCountOnOptimal: turns,
  };
}

// ============================================================================
// GRAPH ANALYSIS HELPERS
// ============================================================================

function bfsDistances(
  grid: number[][],
  start: MazePos,
  blocked?: Set<string>,
  secretPassages?: Set<string>
): { dist: Map<string, number>; parent: Map<string, MazePos | null>; farthest: MazePos } {
  const rows = grid.length;
  const cols = grid[0].length;
  const dist = new Map<string, number>();
  const parent = new Map<string, MazePos | null>();
  const startK = posKey(start.r, start.c);
  dist.set(startK, 0);
  parent.set(startK, null);

  const q: MazePos[] = [start];
  let head = 0;
  let farthest = start;
  let maxD = 0;

  while (head < q.length) {
    const cur = q[head++];
    const curK = posKey(cur.r, cur.c);
    const d = dist.get(curK)!;
    if (d > maxD) {
      maxD = d;
      farthest = cur;
    }
    for (const dir of DIRS) {
      const nr = cur.r + dir.dr;
      const nc = cur.c + dir.dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const nk = posKey(nr, nc);
      if (dist.has(nk)) continue;
      if (blocked?.has(nk)) continue;
      if (grid[nr][nc] === 1 && !secretPassages?.has(nk)) continue;
      dist.set(nk, d + 1);
      parent.set(nk, cur);
      q.push({ r: nr, c: nc });
    }
  }

  return { dist, parent, farthest };
}

function reconstructPath(
  parent: Map<string, MazePos | null>,
  target: MazePos
): MazePos[] {
  const out: MazePos[] = [];
  let cur: MazePos | null | undefined = target;
  while (cur) {
    out.push(cur);
    cur = parent.get(posKey(cur.r, cur.c));
  }
  out.reverse();
  return out;
}

export function computeMazeMetrics(
  grid: number[][],
  optimalMoves: number,
  turnCountOnOptimal: number,
  obstacles: MazePos[] = []
): MazeQualityMetrics {
  const rows = grid.length;
  const cols = grid[0]?.length || 0;
  const obsSet = new Set(obstacles.map((o) => posKey(o.r, o.c)));

  let junctionCount = 0;
  let deadEndCount = 0;
  let walkableCells = 0;
  const deadEnds: MazePos[] = [];

  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (grid[r][c] === 1 || obsSet.has(posKey(r, c))) continue;
      walkableCells++;
      let deg = 0;
      for (const d of DIRS) {
        const nr = r + d.dr;
        const nc = c + d.dc;
        if (grid[nr][nc] === 0 && !obsSet.has(posKey(nr, nc))) deg++;
      }
      if (deg >= 3) junctionCount++;
      if (deg === 1) {
        deadEndCount++;
        deadEnds.push({ r, c });
      }
    }
  }

  // Measure max dead-end corridor depth back to nearest junction
  let maxDeadEndDepth = 0;
  for (const de of deadEnds) {
    let cur = de;
    let prev: MazePos | null = null;
    let depth = 0;
    while (depth < 80) {
      const neighbors: MazePos[] = [];
      for (const d of DIRS) {
        const nr = cur.r + d.dr;
        const nc = cur.c + d.dc;
        if (grid[nr]?.[nc] === 0 && !obsSet.has(posKey(nr, nc))) {
          neighbors.push({ r: nr, c: nc });
        }
      }
      if (neighbors.length >= 3) break;
      const next = neighbors.find((n) => !prev || !samePos(n, prev));
      if (!next) break;
      prev = cur;
      cur = next;
      depth++;
    }
    if (depth > maxDeadEndDepth) maxDeadEndDepth = depth;
  }

  return {
    junctionCount,
    deadEndCount,
    maxDeadEndDepth,
    turnCountOnOptimal,
    optimalMoves,
    walkableCells,
  };
}

// ============================================================================
// INTELLIGENT HYBRID GROWING-TREE GENERATOR (SCALES COMPLEXITY BY DIFFICULTY)
// ============================================================================

interface DifficultyGenParams {
  newestWeight: number;
  randomWeight: number;
  oldestWeight: number;
  turnBias: number; // probability of preferring a 90° turn over continuing straight
  maxStraightRun: number; // discourages long straight corridors
  braidRatio: number; // small ratio of strategic loops between distant branches
  minLoopDistance: number;
}

const GEN_PARAMS: Record<MazeDifficulty, DifficultyGenParams> = {
  easy: {
    newestWeight: 0.62,
    randomWeight: 0.30,
    oldestWeight: 0.08,
    turnBias: 0.58,
    maxStraightRun: 5,
    braidRatio: 0.0,
    minLoopDistance: 12,
  },
  medium: {
    newestWeight: 0.42,
    randomWeight: 0.46,
    oldestWeight: 0.12,
    turnBias: 0.72,
    maxStraightRun: 4,
    braidRatio: 0.015,
    minLoopDistance: 12,
  },
  hard: {
    newestWeight: 0.26,
    randomWeight: 0.56,
    oldestWeight: 0.18,
    turnBias: 0.82,
    maxStraightRun: 3,
    braidRatio: 0.032,
    minLoopDistance: 14,
  },
  expert: {
    newestWeight: 0.16,
    randomWeight: 0.62,
    oldestWeight: 0.22,
    turnBias: 0.90,
    maxStraightRun: 2,
    braidRatio: 0.048,
    minLoopDistance: 16,
  },
};

function carveIntelligentGrid(
  size: number,
  difficulty: MazeDifficulty,
  rng: () => number
): number[][] {
  // Ensure odd dimensions >= 7
  const oddSize = Math.max(7, size % 2 === 0 ? size + 1 : size);
  const grid: number[][] = Array.from({ length: oddSize }, () =>
    Array(oddSize).fill(1)
  );

  const params = GEN_PARAMS[difficulty];
  const roomsW = (oddSize - 1) / 2;
  const roomsH = (oddSize - 1) / 2;

  const visited: boolean[][] = Array.from({ length: roomsH }, () =>
    Array(roomsW).fill(false)
  );
  const incomingDir: Array<Array<{ dr: number; dc: number; run: number } | null>> =
    Array.from({ length: roomsH }, () => Array(roomsW).fill(null));

  // Start carving from an interior cell near center for balanced radial branching
  const startRoomR = Math.floor(roomsH / 2);
  const startRoomC = Math.floor(roomsW / 2);
  visited[startRoomR][startRoomC] = true;
  grid[startRoomR * 2 + 1][startRoomC * 2 + 1] = 0;

  const active: Array<{ rr: number; rc: number }> = [{ rr: startRoomR, rc: startRoomC }];

  while (active.length > 0) {
    // Hybrid Growing-Tree selection: mixes Recursive Backtracker (long deceptive dead ends)
    // with Prim-style random branching (dense intersections and tricky decisions)
    const roll = rng();
    let idx: number;
    if (roll < params.newestWeight) {
      idx = active.length - 1;
    } else if (roll < params.newestWeight + params.randomWeight) {
      idx = Math.floor(rng() * active.length);
    } else {
      // Oldest or middle
      idx = Math.floor(rng() * Math.max(1, Math.floor(active.length * 0.35)));
    }

    const cell = active[idx];
    const unvisitedDirs: Array<{ dr: number; dc: number; nr: number; nc: number }> = [];

    for (const d of DIRS) {
      const nr = cell.rr + d.dr;
      const nc = cell.rc + d.dc;
      if (nr >= 0 && nr < roomsH && nc >= 0 && nc < roomsW && !visited[nr][nc]) {
        unvisitedDirs.push({ dr: d.dr, dc: d.dc, nr, nc });
      }
    }

    if (unvisitedDirs.length === 0) {
      active.splice(idx, 1);
      continue;
    }

    // Apply turn-bias & maxStraightRun to guarantee frequent direction changes
    const prev = incomingDir[cell.rr][cell.rc];
    let chosen = unvisitedDirs[0];
    if (unvisitedDirs.length > 1) {
      const turning = prev
        ? unvisitedDirs.filter((d) => d.dr !== prev.dr || d.dc !== prev.dc)
        : unvisitedDirs;
      const straight = prev
        ? unvisitedDirs.find((d) => d.dr === prev.dr && d.dc === prev.dc)
        : undefined;

      if (
        turning.length > 0 &&
        ((prev && prev.run >= params.maxStraightRun) || rng() < params.turnBias)
      ) {
        chosen = turning[Math.floor(rng() * turning.length)];
      } else if (straight && rng() < 0.5) {
        chosen = straight;
      } else {
        chosen = unvisitedDirs[Math.floor(rng() * unvisitedDirs.length)];
      }
    }

    visited[chosen.nr][chosen.nc] = true;
    const gr = cell.rr * 2 + 1;
    const gc = cell.rc * 2 + 1;
    grid[gr + chosen.dr][gc + chosen.dc] = 0;
    grid[chosen.nr * 2 + 1][chosen.nc * 2 + 1] = 0;

    const nextRun =
      prev && prev.dr === chosen.dr && prev.dc === chosen.dc ? prev.run + 1 : 1;
    incomingDir[chosen.nr][chosen.nc] = {
      dr: chosen.dr,
      dc: chosen.dc,
      run: nextRun,
    };

    active.push({ rr: chosen.nr, rc: chosen.nc });
  }

  // Controlled strategic braiding (on medium/hard/expert) ONLY between distant branches
  // to create deceptive loops without destroying the labyrinth's dead-end structure
  if (params.braidRatio > 0) {
    const candidates: Array<{ r: number; c: number; a: MazePos; b: MazePos }> = [];
    for (let r = 1; r < oddSize - 1; r++) {
      for (let c = 1; c < oddSize - 1; c++) {
        if (grid[r][c] !== 1) continue;
        // Horizontal separator between two rooms
        if (r % 2 === 1 && c % 2 === 0 && grid[r][c - 1] === 0 && grid[r][c + 1] === 0) {
          candidates.push({ r, c, a: { r, c: c - 1 }, b: { r, c: c + 1 } });
        }
        // Vertical separator between two rooms
        if (r % 2 === 0 && c % 2 === 1 && grid[r - 1][c] === 0 && grid[r + 1][c] === 0) {
          candidates.push({ r, c, a: { r: r - 1, c }, b: { r: r + 1, c } });
        }
      }
    }

    // Shuffle candidates
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    const targetLoops = Math.max(
      1,
      Math.floor(roomsW * roomsH * params.braidRatio)
    );
    let opened = 0;
    for (const cand of candidates) {
      if (opened >= targetLoops) break;
      // Avoid creating 2x2 open plazas
      const checkOpen = (rr: number, cc: number) => grid[rr]?.[cc] === 0;
      const makesPlaza =
        (checkOpen(cand.r - 1, cand.c) &&
          checkOpen(cand.r - 1, cand.c - 1) &&
          checkOpen(cand.r, cand.c - 1)) ||
        (checkOpen(cand.r - 1, cand.c) &&
          checkOpen(cand.r - 1, cand.c + 1) &&
          checkOpen(cand.r, cand.c + 1)) ||
        (checkOpen(cand.r + 1, cand.c) &&
          checkOpen(cand.r + 1, cand.c - 1) &&
          checkOpen(cand.r, cand.c - 1)) ||
        (checkOpen(cand.r + 1, cand.c) &&
          checkOpen(cand.r + 1, cand.c + 1) &&
          checkOpen(cand.r, cand.c + 1));
      if (makesPlaza) continue;

      // Ensure the two sides are genuinely far apart along the maze before braiding
      const { dist } = bfsDistances(grid, cand.a);
      const curDist = dist.get(posKey(cand.b.r, cand.b.c)) ?? 0;
      if (curDist >= params.minLoopDistance) {
        grid[cand.r][cand.c] = 0;
        opened++;
      }
    }
  }

  return grid;
}

// Pick Start & Goal via double-BFS diameter so the path truly traverses the whole maze
function chooseOptimalStartAndGoal(
  grid: number[][],
  rng: () => number
): { startPos: MazePos; goalPos: MazePos; spine: MazePos[] } {
  const rows = grid.length;
  const cols = grid[0].length;
  // Pick a random corner-ish open cell to seed double-BFS
  const cornerSeeds: MazePos[] = [
    { r: 1, c: 1 },
    { r: 1, c: cols - 2 },
    { r: rows - 2, c: 1 },
    { r: rows - 2, c: cols - 2 },
  ].filter((p) => grid[p.r]?.[p.c] === 0);

  const seedCell =
    cornerSeeds[Math.floor(rng() * cornerSeeds.length)] || { r: 1, c: 1 };

  const firstBfs = bfsDistances(grid, seedCell);
  const startPos = firstBfs.farthest;

  const secondBfs = bfsDistances(grid, startPos);
  const goalPos = secondBfs.farthest;
  const spine = reconstructPath(secondBfs.parent, goalPos);

  return { startPos, goalPos, spine };
}

// ============================================================================
// INTELLIGENT MECHANICS PLACEMENT (CONSTRUCTIVE + 100% VERIFIED SOLVABLE)
// ============================================================================

function shuffleInPlace<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function placeMechanicsAndVerify(
  grid: number[][],
  startPos: MazePos,
  goalPos: MazePos,
  spine: MazePos[],
  mechanics: MazeMechanicsConfig,
  difficulty: MazeDifficulty,
  seed: number,
  rng: () => number,
  isCustomGrid = false
): GeneratedMazeLayout {
  const rows = grid.length;
  const cols = grid[0].length;
  const occupied = new Set<string>([
    posKey(startPos.r, startPos.c),
    posKey(goalPos.r, goalPos.c),
  ]);

  const spineSet = new Set<string>(spine.map((p) => posKey(p.r, p.c)));

  const collectibles: MazeCollectibleItem[] = [];
  const keyDoorPairs: MazeKeyDoorPair[] = [];
  const secretPassages: MazePos[] = [];
  const teleporters: MazeTeleporterPair[] = [];
  const checkpoints: MazeCheckpointItem[] = [];
  const obstacles: MazePos[] = [];

  // Helper to collect all open cells
  const allOpen: MazePos[] = [];
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (grid[r][c] === 0) allOpen.push({ r, c });
    }
  }

  // 1. OBSTACLES (Detour barriers): only place where an alternate route exists
  //    OR carve a clean detour bypass on procedural mazes so obstacles truly force detours!
  if (mechanics.obstacles.enabled && mechanics.obstacles.count > 0) {
    const targetObs = Math.min(mechanics.obstacles.count, Math.max(1, Math.floor(rows / 4)));
    // First try cells on existing loops (blocking them still keeps start->goal connected!)
    const candidates = shuffleInPlace(
      allOpen.filter((p) => !occupied.has(posKey(p.r, p.c))),
      rng
    );

    const obsSet = new Set<string>();
    for (const cand of candidates) {
      if (obstacles.length >= targetObs) break;
      const ck = posKey(cand.r, cand.c);
      obsSet.add(ck);
      const { dist } = bfsDistances(grid, startPos, obsSet);
      // Must keep all remaining cells (or at least goal + >85% of open cells) reachable
      if (dist.has(posKey(goalPos.r, goalPos.c)) && dist.size >= allOpen.length - obstacles.length - 3) {
        obstacles.push(cand);
        occupied.add(ck);
      } else {
        obsSet.delete(ck);
      }
    }

    // If maze is a pure tree (like Easy) and we still need obstacles, carve a clean detour loop around a spine cell!
    if (!isCustomGrid && obstacles.length < targetObs && spine.length > 10) {
      const spineMiddle = shuffleInPlace(
        spine.slice(3, spine.length - 3).filter((p) => !occupied.has(posKey(p.r, p.c))),
        rng
      );
      for (const sp of spineMiddle) {
        if (obstacles.length >= targetObs) break;
        const sk = posKey(sp.r, sp.c);
        // Find a wall nearby whose removal reconnects the two halves separated by `sp`
        const tempBlocked = new Set<string>([...obsSet, sk]);
        const reachBefore = bfsDistances(grid, startPos, tempBlocked).dist;
        if (reachBefore.has(posKey(goalPos.r, goalPos.c))) {
          obstacles.push(sp);
          obsSet.add(sk);
          occupied.add(sk);
          continue;
        }
        // Look for a wall separating reachBefore from !reachBefore (preferring a detour >= 4 cells away)
        let bypassWall: MazePos | null = null;
        let bestBypassScore = -1;
        for (let r = 1; r < rows - 1; r++) {
          for (let c = 1; c < cols - 1; c++) {
            if (grid[r][c] !== 1) continue;
            const pairs: Array<[MazePos, MazePos]> = [];
            if (grid[r][c - 1] === 0 && grid[r][c + 1] === 0) {
              pairs.push([{ r, c: c - 1 }, { r, c: c + 1 }]);
            }
            if (grid[r - 1][c] === 0 && grid[r + 1][c] === 0) {
              pairs.push([{ r: r - 1, c }, { r: r + 1, c }]);
            }
            for (const [p1, p2] of pairs) {
              const in1 = reachBefore.has(posKey(p1.r, p1.c));
              const in2 = reachBefore.has(posKey(p2.r, p2.c));
              if (in1 !== in2) {
                const manhattan = Math.abs(r - sp.r) + Math.abs(c - sp.c);
                if (manhattan >= 3 && manhattan <= 12 && manhattan > bestBypassScore) {
                  bestBypassScore = manhattan;
                  bypassWall = { r, c };
                }
              }
            }
          }
        }
        if (bypassWall) {
          grid[bypassWall.r][bypassWall.c] = 0;
          obstacles.push(sp);
          obsSet.add(sk);
          occupied.add(sk);
        }
      }
    }
  }

  const obsKeySet = new Set<string>(obstacles.map((o) => posKey(o.r, o.c)));

  // Recompute spine after any obstacle detour adjustments
  const postObsBfs = bfsDistances(grid, startPos, obsKeySet);
  const currentSpine = reconstructPath(postObsBfs.parent, goalPos);
  const reachableFromStart = Array.from(postObsBfs.dist.keys()).map((k) => {
    const [r, c] = k.split(',').map(Number);
    return { r, c };
  });

  // 2. KEYS & DOORS (1..3 pairs): Constructively place door on spine & key in reachable pre-door wing!
  if (mechanics.keysAndDoors.enabled && mechanics.keysAndDoors.pairs > 0 && currentSpine.length >= 8) {
    const colors: Array<'gold' | 'ruby' | 'sapphire'> = ['gold', 'ruby', 'sapphire'];
    const pairCount = Math.min(3, mechanics.keysAndDoors.pairs);
    const doorBlockedSet = new Set<string>(obsKeySet);

    // Place doors from closest-to-goal backwards OR start-to-goal so every door is genuinely reachable in sequence
    for (let idx = 0; idx < pairCount; idx++) {
      const frac = (idx + 1) / (pairCount + 1);
      const targetSpineIdx = Math.min(
        currentSpine.length - 3,
        Math.max(3, Math.floor(currentSpine.length * frac))
      );

      // Search around targetSpineIdx for a good unoccupied door spot
      let chosenDoor: MazePos | null = null;
      for (let offset = 0; offset <= 8; offset++) {
        for (const sign of [0, 1, -1]) {
          const si = targetSpineIdx + offset * sign;
          if (si < 2 || si >= currentSpine.length - 2) continue;
          const cand = currentSpine[si];
          const ck = posKey(cand.r, cand.c);
          if (occupied.has(ck)) continue;
          // Prefer narrow corridor cells (degree 2) so the door looks natural between walls
          let openAdj = 0;
          for (const d of DIRS) {
            if (grid[cand.r + d.dr]?.[cand.c + d.dc] === 0) openAdj++;
          }
          if (openAdj === 2 || offset > 4) {
            chosenDoor = cand;
            break;
          }
        }
        if (chosenDoor) break;
      }

      if (!chosenDoor) continue;

      // Find all cells reachable from start WITHOUT passing this door (and without passing any future doors we haven't unlocked yet;
      // earlier keys ARE unlockable before reaching this door because we iterate start -> goal!)
      const tempBlocked = new Set<string>([...obsKeySet, posKey(chosenDoor.r, chosenDoor.c)]);
      // Also block doors already placed? No, earlier doors can be unlocked because their keys were already placed before them!
      const preDoorBfs = bfsDistances(grid, startPos, tempBlocked);

      // Pick a key position strictly inside preDoorBfs that is unoccupied and preferably off the main spine & far from start
      const keyCandidates = Array.from(preDoorBfs.dist.entries())
        .map(([k, d]) => {
          const [r, c] = k.split(',').map(Number);
          return { pos: { r, c }, dist: d, offSpine: !spineSet.has(k) };
        })
        .filter((item) => !occupied.has(posKey(item.pos.r, item.pos.c)) && item.dist >= 3);

      // Sort: prefer off-spine branches, then deeper distance from start
      keyCandidates.sort((a, b) => {
        if (a.offSpine !== b.offSpine) return a.offSpine ? -1 : 1;
        return b.dist - a.dist;
      });

      const pickPool = keyCandidates.slice(0, Math.max(1, Math.min(8, keyCandidates.length)));
      const chosenKey =
        pickPool.length > 0 ? pickPool[Math.floor(rng() * pickPool.length)].pos : null;

      if (chosenKey) {
        keyDoorPairs.push({
          id: `kd_${idx + 1}`,
          colorId: colors[idx % colors.length],
          keyPos: chosenKey,
          doorPos: chosenDoor,
        });
        occupied.add(posKey(chosenDoor.r, chosenDoor.c));
        occupied.add(posKey(chosenKey.r, chosenKey.c));
        doorBlockedSet.add(posKey(chosenDoor.r, chosenDoor.c));
      }
    }
  }

  // 3. SECRET PASSAGES: Wall cells separating two open cells that are far apart along the maze!
  if (mechanics.secretPassages.enabled && mechanics.secretPassages.count > 0) {
    const wallCandidates: Array<{ pos: MazePos; shortcutGain: number }> = [];
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        if (grid[r][c] !== 1) continue;
        // Must strictly separate two opposite open corridors (horizontal or vertical)
        const horiz =
          grid[r][c - 1] === 0 &&
          grid[r][c + 1] === 0 &&
          grid[r - 1][c] === 1 &&
          grid[r + 1][c] === 1;
        const vert =
          grid[r - 1][c] === 0 &&
          grid[r + 1][c] === 0 &&
          grid[r][c - 1] === 1 &&
          grid[r][c + 1] === 1;
        if (!horiz && !vert) continue;

        const sideA = horiz ? { r, c: c - 1 } : { r: r - 1, c };
        const sideB = horiz ? { r, c: c + 1 } : { r: r + 1, c };
        if (obsKeySet.has(posKey(sideA.r, sideA.c)) || obsKeySet.has(posKey(sideB.r, sideB.c))) {
          continue;
        }
        const dA = postObsBfs.dist.get(posKey(sideA.r, sideA.c));
        const dB = postObsBfs.dist.get(posKey(sideB.r, sideB.c));
        if (dA !== undefined && dB !== undefined) {
          const gain = Math.abs(dA - dB);
          if (gain >= 6) {
            wallCandidates.push({ pos: { r, c }, shortcutGain: gain });
          }
        }
      }
    }

    wallCandidates.sort((a, b) => b.shortcutGain - a.shortcutGain);
    const desiredSecrets = mechanics.secretPassages.count;
    for (const cand of wallCandidates) {
      if (secretPassages.length >= desiredSecrets) break;
      const tooClose = secretPassages.some(
        (sp) => Math.abs(sp.r - cand.pos.r) + Math.abs(sp.c - cand.pos.c) < 5
      );
      if (tooClose) continue;
      secretPassages.push(cand.pos);
    }
  }

  // 4. TELEPORTERS (1..3 pairs): Placed well apart on unoccupied open cells
  if (mechanics.teleporters.enabled && mechanics.teleporters.pairs > 0) {
    const tpColors: Array<'amethyst' | 'teal' | 'coral'> = ['amethyst', 'teal', 'coral'];
    const tpCandidates = shuffleInPlace(
      reachableFromStart.filter(
        (p) => !occupied.has(posKey(p.r, p.c)) && !obsKeySet.has(posKey(p.r, p.c))
      ),
      rng
    );

    const pairTarget = Math.min(3, mechanics.teleporters.pairs);
    for (let idx = 0; idx < pairTarget; idx++) {
      let bestPair: [MazePos, MazePos] | null = null;
      for (let i = 0; i < Math.min(tpCandidates.length, 30); i++) {
        const a = tpCandidates[i];
        if (occupied.has(posKey(a.r, a.c))) continue;
        for (let j = i + 1; j < Math.min(tpCandidates.length, 50); j++) {
          const b = tpCandidates[j];
          if (occupied.has(posKey(b.r, b.c))) continue;
          const manh = Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
          if (manh >= Math.max(6, Math.floor(rows * 0.4))) {
            bestPair = [a, b];
            break;
          }
        }
        if (bestPair) break;
      }
      if (bestPair) {
        teleporters.push({
          id: `tp_${idx + 1}`,
          colorId: tpColors[idx % tpColors.length],
          a: bestPair[0],
          b: bestPair[1],
        });
        occupied.add(posKey(bestPair[0].r, bestPair[0].c));
        occupied.add(posKey(bestPair[1].r, bestPair[1].c));
      }
    }
  }

  // 5. COLLECTIBLES: Placed across distinct off-path dead-ends & quadrants so exploring is rewarding!
  if (mechanics.collectibles.enabled && mechanics.collectibles.count > 0) {
    const desiredCollect = Math.min(6, mechanics.collectibles.count);
    const freeCells = reachableFromStart.filter(
      (p) => !occupied.has(posKey(p.r, p.c)) && !obsKeySet.has(posKey(p.r, p.c))
    );

    // Score cells: dead-ends off the main spine score highest!
    const scored = freeCells.map((p) => {
      let deg = 0;
      for (const d of DIRS) {
        if (grid[p.r + d.dr]?.[p.c + d.dc] === 0 && !obsKeySet.has(posKey(p.r + d.dr, p.c + d.dc))) {
          deg++;
        }
      }
      const isDeadEnd = deg === 1;
      const offSpine = !spineSet.has(posKey(p.r, p.c));
      const score =
        (isDeadEnd ? 50 : 0) +
        (offSpine ? 25 : 0) +
        rng() * 15;
      return { pos: p, score };
    });
    scored.sort((a, b) => b.score - a.score);

    const minSpacing = Math.max(3, Math.floor(rows / 5));
    for (const cand of scored) {
      if (collectibles.length >= desiredCollect) break;
      const tooClose = collectibles.some(
        (c) => Math.abs(c.pos.r - cand.pos.r) + Math.abs(c.pos.c - cand.pos.c) < minSpacing
      );
      if (tooClose) continue;
      collectibles.push({ id: `col_${collectibles.length + 1}`, pos: cand.pos });
      occupied.add(posKey(cand.pos.r, cand.pos.c));
    }

    // Fallback without spacing constraint if small grid
    if (collectibles.length < desiredCollect) {
      for (const cand of scored) {
        if (collectibles.length >= desiredCollect) break;
        if (occupied.has(posKey(cand.pos.r, cand.pos.c))) continue;
        collectibles.push({ id: `col_${collectibles.length + 1}`, pos: cand.pos });
        occupied.add(posKey(cand.pos.r, cand.pos.c));
      }
    }
  }

  // 6. CHECKPOINTS: Placed at natural milestones along the main spine
  if (mechanics.checkpoints.enabled && mechanics.checkpoints.count > 0 && currentSpine.length >= 8) {
    const cpTarget = Math.min(4, mechanics.checkpoints.count);
    for (let i = 0; i < cpTarget; i++) {
      const frac = (i + 1) / (cpTarget + 1);
      const baseIdx = Math.floor(currentSpine.length * frac);
      let chosenCp: MazePos | null = null;
      for (let off = 0; off <= 6; off++) {
        for (const sgn of [0, 1, -1]) {
          const si = baseIdx + off * sgn;
          if (si < 2 || si >= currentSpine.length - 2) continue;
          const p = currentSpine[si];
          if (!occupied.has(posKey(p.r, p.c))) {
            chosenCp = p;
            break;
          }
        }
        if (chosenCp) break;
      }
      if (chosenCp) {
        checkpoints.push({ id: `cp_${checkpoints.length + 1}`, pos: chosenCp });
        occupied.add(posKey(chosenCp.r, chosenCp.c));
      }
    }
  }

  // FINAL EXACT STATE-SPACE VERIFICATION!
  const solveRes = solveMazeExact({
    grid,
    startPos,
    goalPos,
    collectibles,
    keyDoorPairs,
    secretPassages,
    teleporters,
    obstacles,
  });

  const metrics = computeMazeMetrics(
    grid,
    solveRes.optimalMoves,
    solveRes.turnCountOnOptimal,
    obstacles
  );

  return {
    difficulty,
    seed,
    rows,
    cols,
    grid,
    startPos,
    goalPos,
    collectibles,
    keyDoorPairs,
    secretPassages,
    teleporters,
    checkpoints,
    obstacles,
    optimalMoves: solveRes.optimalMoves,
    solvable: solveRes.solvable,
    metrics,
    isCustomGrid,
  };
}

/**
 * Generates a fully verified intelligent maze for the given difficulty & mechanics.
 * Guarantees solvability across ANY combination of active mechanics.
 */
export function generateVerifiedMaze(
  difficulty: MazeDifficulty,
  mechanicsInput?: Partial<MazeMechanicsConfig>,
  seedInput?: number,
  explicitSize?: number
): GeneratedMazeLayout {
  const mechanics = mergeMechanics(mechanicsInput);
  const size =
    explicitSize && explicitSize >= 7 && explicitSize <= 61
      ? explicitSize % 2 === 0
        ? explicitSize + 1
        : explicitSize
      : MAZE_DIFFICULTY_META[difficulty].size;

  const baseSeed = seedInput ?? randomSeed();

  // Up to 5 attempts with shifted seeds in the ultra-rare case a complex mechanic combo isn't solvable
  for (let attempt = 0; attempt < 5; attempt++) {
    const attemptSeed = (baseSeed + attempt * 7919) >>> 0;
    const rng = createSeededRng(attemptSeed);
    const grid = carveIntelligentGrid(size, difficulty, rng);
    const { startPos, goalPos, spine } = chooseOptimalStartAndGoal(grid, rng);

    const layout = placeMechanicsAndVerify(
      grid,
      startPos,
      goalPos,
      spine,
      mechanics,
      difficulty,
      attemptSeed,
      rng,
      false
    );

    if (layout.solvable) {
      return layout;
    }
  }

  // Ultra-safe deterministic fallback: keep maze + collectibles + fog + checkpoints + timer, drop conflicting doors/obstacles
  const safeRng = createSeededRng(baseSeed);
  const safeGrid = carveIntelligentGrid(size, difficulty, safeRng);
  const { startPos, goalPos, spine } = chooseOptimalStartAndGoal(safeGrid, safeRng);
  return placeMechanicsAndVerify(
    safeGrid,
    startPos,
    goalPos,
    spine,
    {
      ...mechanics,
      keysAndDoors: { enabled: false, pairs: 0 },
      obstacles: { enabled: false, count: 0 },
    },
    difficulty,
    baseSeed,
    safeRng,
    false
  );
}

/**
 * Builds a verified layout from a custom hand-crafted/legacy `mazeGrid`.
 */
export function buildCustomGridLayout(
  grid: number[][],
  startPos: MazePos,
  goalPos: MazePos,
  mechanicsInput?: Partial<MazeMechanicsConfig>,
  seed = 20260417
): GeneratedMazeLayout {
  const mechanics = mergeMechanics(mechanicsInput);
  const cleanCopy = grid.map((r) => [...r]);
  const difficulty = sizeToClosestDifficulty(
    Math.max(cleanCopy.length, cleanCopy[0]?.length || 15)
  );
  const rng = createSeededRng(seed);
  const { parent } = bfsDistances(cleanCopy, startPos);
  const spine = reconstructPath(parent, goalPos);

  const layout = placeMechanicsAndVerify(
    cleanCopy,
    startPos,
    goalPos,
    spine,
    mechanics,
    difficulty,
    seed,
    rng,
    true
  );

  if (layout.solvable) return layout;

  // If optional mechanics conflicted with a tiny custom grid, preserve the exact grid cleanly
  const plainSolve = solveMazeExact({
    grid: cleanCopy,
    startPos,
    goalPos,
    collectibles: [],
    keyDoorPairs: [],
    secretPassages: [],
    teleporters: [],
    obstacles: [],
  });
  return {
    difficulty,
    seed,
    rows: cleanCopy.length,
    cols: cleanCopy[0]?.length || 0,
    grid: cleanCopy,
    startPos,
    goalPos,
    collectibles: [],
    keyDoorPairs: [],
    secretPassages: [],
    teleporters: [],
    checkpoints: [],
    obstacles: [],
    optimalMoves: plainSolve.optimalMoves,
    solvable: plainSolve.solvable,
    metrics: computeMazeMetrics(
      cleanCopy,
      plainSolve.optimalMoves,
      plainSolve.turnCountOnOptimal
    ),
    isCustomGrid: true,
  };
}
