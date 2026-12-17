export type MazeAssetKind = 'svg' | 'icon' | 'image' | 'emoji';

export interface MazeVisualAsset {
  kind: MazeAssetKind;
  value: string;
  color?: string;
  scale?: number; // 0.55 to 1.45 (default 1)
  offsetX?: number; // -30 to 30 (% of cell size)
  offsetY?: number; // -30 to 30 (% of cell size)
}

export interface MazeTextureConfig {
  imageUrl?: string;
  fit?: 'tile' | 'cell'; // 'tile' repeats seamlessly across maze, 'cell' scales cleanly inside each tile
  scale?: number; // 0.4 to 2.5
  offsetX?: number; // -50 to 50 (% of tile)
  offsetY?: number; // -50 to 50 (% of tile)
  opacity?: number; // 0.15 to 1
}

export type MazeWallStyle =
  | 'snowy_roof'
  | 'moss_hedge'
  | 'valbrume_houses'
  | 'bamboo'
  | 'autumn_wood'
  | 'christmas_pine'
  | 'starry_indigo'
  | 'bookshelf'
  | 'stationery'
  | 'coastal_rock'
  | 'castle_stone'
  | 'pastel_blocks'
  | 'stone'
  | 'hedge'
  | 'wood'
  | 'crystal'
  | 'parchment'
  | 'solid';

export type MazePathStyle =
  | 'clean'
  | 'snow'
  | 'cobble'
  | 'zen_sand'
  | 'earth'
  | 'parquet'
  | 'dot_grid'
  | 'sand_shells'
  | 'flagstone'
  | 'pastel_tile'
  | 'sand'
  | 'dots';

export type MazeDecorStyle =
  | 'none'
  | 'snow_sparkles'
  | 'forest_flora'
  | 'lanterns'
  | 'sakura'
  | 'autumn_leaves'
  | 'christmas_lights'
  | 'stars'
  | 'books_candles'
  | 'stationery_doodles'
  | 'seashells'
  | 'torches'
  | 'pastel_hearts';

export type MazeTrailStyle = 'dots' | 'line' | 'glow' | 'footprints';
export type MazeFogStyle = 'mist' | 'night' | 'clouds' | 'parchment';
export type MazeBorderStyle = 'none' | 'solid' | 'double' | 'ornate';
export type MazeElevationLevel = 'none' | 'soft' | 'medium' | 'deep';

export type MazeAmbientEffectId =
  | 'snow'
  | 'falling_leaves'
  | 'flower_petals'
  | 'fireflies'
  | 'twinkling_stars'
  | 'light_rain'
  | 'glowing_lanterns'
  | 'animated_mist';

export interface MazeAmbientEffectSetting {
  enabled: boolean;
  intensity: number; // 10..100
}

export type MazeAmbientEffectsConfig = Record<
  MazeAmbientEffectId,
  MazeAmbientEffectSetting
>;

export type MazeThemePresetId =
  | 'snowy_village'
  | 'enchanted_forest'
  | 'valbrume_village'
  | 'japanese_garden'
  | 'autumn'
  | 'christmas'
  | 'starry_night'
  | 'library'
  | 'creative_studio'
  | 'seaside'
  | 'mysterious_castle'
  | 'pastel_kawaii';

export interface MazeThemeConfig {
  presetId?: MazeThemePresetId | 'custom';
  playerAsset: MazeVisualAsset;
  goalAsset: MazeVisualAsset;
  // Optional custom assets for mechanics & decor
  collectibleAsset?: MazeVisualAsset;
  keyAsset?: MazeVisualAsset;
  doorAsset?: MazeVisualAsset;
  obstacleAsset?: MazeVisualAsset;
  decorAsset?: MazeVisualAsset;
  // Walls
  wallStyle: MazeWallStyle;
  wallColor: string;
  wallAccentColor?: string;
  wallTexture?: MazeTextureConfig;
  // Paths
  pathStyle: MazePathStyle;
  pathColor: string;
  pathAccentColor?: string;
  pathTexture?: MazeTextureConfig;
  // Background
  backgroundColor: string;
  backgroundImageUrl?: string;
  backgroundOpacity?: number; // 0.08..0.9
  backgroundFit?: 'cover' | 'contain' | 'tile';
  backgroundScale?: number; // 0.5..2.0
  backgroundOffsetX?: number; // -50..50
  backgroundOffsetY?: number; // -50..50
  // Borders, Corners, Relief & Shadows
  borderColor?: string;
  borderWidth?: number; // 0..12
  borderStyle?: MazeBorderStyle;
  wallRadius?: number; // 0..10 (px scaled with cell)
  boardRadius?: number; // 0..24
  wallElevation?: MazeElevationLevel;
  // Decorative elements on walls/corners
  decorStyle?: MazeDecorStyle;
  decorDensity?: number; // 0..100
  // Trail
  trailColor?: string;
  trailOpacity?: number; // 0.15..0.95
  trailStyle?: MazeTrailStyle;
  // Fog of war appearance
  fogColor?: string;
  fogStyle?: MazeFogStyle;
  fogOpacity?: number; // 0.5..0.98
  // Luminous effects
  glowEnabled?: boolean;
  glowColor?: string;
  glowIntensity?: number; // 0..100
  // Lightweight ambient animations
  ambientEffects?: Partial<MazeAmbientEffectsConfig>;
}

export const MAZE_AMBIENT_EFFECT_IDS: MazeAmbientEffectId[] = [
  'snow',
  'falling_leaves',
  'flower_petals',
  'fireflies',
  'twinkling_stars',
  'light_rain',
  'glowing_lanterns',
  'animated_mist',
];

export const DEFAULT_AMBIENT_EFFECTS: MazeAmbientEffectsConfig = {
  snow: { enabled: false, intensity: 45 },
  falling_leaves: { enabled: false, intensity: 40 },
  flower_petals: { enabled: false, intensity: 40 },
  fireflies: { enabled: false, intensity: 45 },
  twinkling_stars: { enabled: false, intensity: 50 },
  light_rain: { enabled: false, intensity: 35 },
  glowing_lanterns: { enabled: false, intensity: 45 },
  animated_mist: { enabled: false, intensity: 35 },
};

export function createAmbientEffects(
  overrides?: Partial<
    Record<MazeAmbientEffectId, Partial<MazeAmbientEffectSetting>>
  >
): MazeAmbientEffectsConfig {
  const out = {} as MazeAmbientEffectsConfig;
  for (const id of MAZE_AMBIENT_EFFECT_IDS) {
    const raw = overrides?.[id];
    out[id] = {
      enabled: Boolean(raw?.enabled),
      intensity: Math.min(
        100,
        Math.max(10, Number(raw?.intensity) || DEFAULT_AMBIENT_EFFECTS[id].intensity)
      ),
    };
  }
  return out;
}

export const MAZE_AMBIENT_EFFECTS_META: Array<{
  id: MazeAmbientEffectId;
  label: string;
  desc: string;
}> = [
  { id: 'snow', label: 'Chute de neige', desc: 'Flocons doux dérivant lentement' },
  { id: 'falling_leaves', label: 'Feuilles qui tombent', desc: 'Feuilles d’automne virevoltantes' },
  { id: 'flower_petals', label: 'Pétales de fleurs', desc: 'Pétales de cerisier rosés' },
  { id: 'fireflies', label: 'Lucioles', desc: 'Points dorés flottant en forêt' },
  { id: 'twinkling_stars', label: 'Étoiles scintillantes', desc: 'Étincelles célestes discrètes' },
  { id: 'light_rain', label: 'Pluie légère', desc: 'Fines gouttes diagonales apaisantes' },
  { id: 'glowing_lanterns', label: 'Lanternes lumineuses', desc: 'Halos ambrés chaleureux' },
  { id: 'animated_mist', label: 'Brume animée', desc: 'Voile léger glissant sur les bords' },
];

export const MAZE_WALL_STYLES: Array<{
  id: MazeWallStyle;
  label: string;
  desc: string;
}> = [
  { id: 'snowy_roof', label: 'Toits & murs enneigés', desc: 'Bleu nuit coiffé de neige douce' },
  { id: 'moss_hedge', label: 'Haie mousse & fleurs', desc: 'Feuillage enchanté et touches fleuries' },
  { id: 'valbrume_houses', label: 'Maisons de Valbrume', desc: 'Ardoise, fenêtres chaudes et pierres' },
  { id: 'bamboo', label: 'Bambous zen', desc: 'Tiges de bambou et pierres de jardin' },
  { id: 'autumn_wood', label: 'Bois & feuillage d’automne', desc: 'Écorce chaude et feuilles dorées' },
  { id: 'christmas_pine', label: 'Sapins & guirlandes', desc: 'Aiguilles de pin et perles lumineuses' },
  { id: 'starry_indigo', label: 'Voûte étoilée', desc: 'Indigo profond parsemé d’étoiles d’or' },
  { id: 'bookshelf', label: 'Étagères de livres', desc: 'Tranches de livres reliés sur bois chaud' },
  { id: 'stationery', label: 'Papeterie & carnet', desc: 'Motifs aquarelle, washi et crayons' },
  { id: 'coastal_rock', label: 'Rochers côtiers', desc: 'Galets marins et reflets d’écume' },
  { id: 'castle_stone', label: 'Pierre de château', desc: 'Maçonnerie ancienne et joints ciselés' },
  { id: 'pastel_blocks', label: 'Douceur pastel', desc: 'Blocs festonnés aux tons poudrés' },
  { id: 'hedge', label: 'Haie classique', desc: 'Feuillage dense façon jardin anglais' },
  { id: 'stone', label: 'Pierre taillée', desc: 'Blocs réguliers avec relief subtil' },
  { id: 'wood', label: 'Chalet bois', desc: 'Planches chaleureuses et rainures' },
  { id: 'crystal', label: 'Cristal givré', desc: 'Facettes lumineuses hivernales' },
  { id: 'parchment', label: 'Encre & parchemin', desc: 'Trait d’illustration éditoriale' },
  { id: 'solid', label: 'Uni épuré', desc: 'Minimaliste et ultra-lisible' },
];

export const MAZE_PATH_STYLES: Array<{
  id: MazePathStyle;
  label: string;
  desc: string;
}> = [
  { id: 'snow', label: 'Neige fraîche', desc: 'Chemins blancs aux reflets argentés' },
  { id: 'cobble', label: 'Ruelles pavées', desc: 'Pavés doux et réguliers' },
  { id: 'zen_sand', label: 'Sable ratissé zen', desc: 'Ondes calmes de jardin japonais' },
  { id: 'earth', label: 'Sentier de terre', desc: 'Chemin naturel chaleureux' },
  { id: 'parquet', label: 'Parquet bois', desc: 'Lames de parquet chevronnées' },
  { id: 'dot_grid', label: 'Carnet pointillé', desc: 'Papier papeterie à petits points' },
  { id: 'sand_shells', label: 'Sable & coquillages', desc: 'Plage douce au grain délicat' },
  { id: 'flagstone', label: 'Dalles anciennes', desc: 'Pierres plates de château' },
  { id: 'pastel_tile', label: 'Carreaux pastel', desc: 'Trame douce et lumineuse' },
  { id: 'sand', label: 'Sable fin', desc: 'Texture organique légère' },
  { id: 'dots', label: 'Pointillés kawaii', desc: 'Motif délicat de carnet' },
  { id: 'clean', label: 'Uni doux', desc: 'Surface claire et reposante' },
];

export const MAZE_DECOR_STYLES: Array<{
  id: MazeDecorStyle;
  label: string;
}> = [
  { id: 'none', label: 'Aucun' },
  { id: 'snow_sparkles', label: 'Flocons & reflets argentés' },
  { id: 'forest_flora', label: 'Fleurs & petits champignons' },
  { id: 'lanterns', label: 'Lanternes de Valbrume' },
  { id: 'sakura', label: 'Fleurs de cerisier' },
  { id: 'autumn_leaves', label: 'Feuilles orangées' },
  { id: 'christmas_lights', label: 'Guirlandes lumineuses' },
  { id: 'stars', label: 'Étoiles dorées' },
  { id: 'books_candles', label: 'Bougies & marque-pages' },
  { id: 'stationery_doodles', label: 'Étoiles & coups de crayon' },
  { id: 'seashells', label: 'Petits coquillages' },
  { id: 'torches', label: 'Bougies & flammes anciennes' },
  { id: 'pastel_hearts', label: 'Cœurs & fleurs pastel' },
];

export const MAZE_TRAIL_STYLES: Array<{ id: MazeTrailStyle; label: string }> = [
  { id: 'dots', label: 'Perles douces' },
  { id: 'line', label: 'Fil continu' },
  { id: 'glow', label: 'Halo lumineux' },
  { id: 'footprints', label: 'Petits pas' },
];

export const MAZE_FOG_STYLES: Array<{ id: MazeFogStyle; label: string }> = [
  { id: 'mist', label: 'Brume veloutée' },
  { id: 'night', label: 'Voile nocturne' },
  { id: 'clouds', label: 'Nuages cotonneux' },
  { id: 'parchment', label: 'Ombre de carte ancienne' },
];

export const MAZE_BORDER_STYLES: Array<{ id: MazeBorderStyle; label: string }> = [
  { id: 'ornate', label: 'Cadre orné' },
  { id: 'double', label: 'Double filet' },
  { id: 'solid', label: 'Bordure simple' },
  { id: 'none', label: 'Sans bordure' },
];

export interface MazeThemePresetDef {
  id: MazeThemePresetId;
  name: string;
  subtitle: string;
  swatches: [string, string, string];
  theme: MazeThemeConfig;
}

export type MazeThemePreset = MazeThemePresetDef;

export const MAZE_THEME_PRESETS: MazeThemePresetDef[] = [
  {
    id: 'snowy_village',
    name: 'Village enneigé',
    subtitle: 'Murs bleu nuit enneigés, chemins blancs et touches argentées',
    swatches: ['#1E3252', '#F8FBFF', '#C8D8EC'],
    theme: {
      presetId: 'snowy_village',
      playerAsset: { kind: 'svg', value: 'silver_envelope', scale: 1 },
      goalAsset: { kind: 'svg', value: 'belfry', scale: 1.06 },
      wallStyle: 'snowy_roof',
      wallColor: '#1E3252',
      wallAccentColor: '#DCE8F7',
      pathStyle: 'snow',
      pathColor: '#F8FBFF',
      pathAccentColor: '#CFE0F5',
      backgroundColor: '#E5EEF8',
      backgroundImageUrl: '',
      backgroundOpacity: 0.28,
      backgroundFit: 'cover',
      borderColor: '#94A9C7',
      borderWidth: 5,
      borderStyle: 'ornate',
      wallRadius: 4,
      boardRadius: 16,
      wallElevation: 'medium',
      decorStyle: 'snow_sparkles',
      decorDensity: 55,
      trailColor: '#7A9EC4',
      trailOpacity: 0.42,
      trailStyle: 'dots',
      fogColor: '#15243D',
      fogStyle: 'mist',
      fogOpacity: 0.88,
      glowEnabled: true,
      glowColor: '#DCEBFF',
      glowIntensity: 55,
      ambientEffects: createAmbientEffects({
        snow: { enabled: true, intensity: 48 },
      }),
    },
  },
  {
    id: 'enchanted_forest',
    name: 'Forêt enchantée',
    subtitle: 'Végétation, mousse veloutée, fleurs et champignons',
    swatches: ['#224934', '#F3EFE4', '#D98E54'],
    theme: {
      presetId: 'enchanted_forest',
      playerAsset: { kind: 'svg', value: 'fox', scale: 1 },
      goalAsset: { kind: 'svg', value: 'mushroom', scale: 1.04 },
      wallStyle: 'moss_hedge',
      wallColor: '#224934',
      wallAccentColor: '#6EA36E',
      pathStyle: 'earth',
      pathColor: '#F3EFE4',
      pathAccentColor: '#DFD4BE',
      backgroundColor: '#E3E9DD',
      backgroundImageUrl: '',
      backgroundOpacity: 0.25,
      backgroundFit: 'cover',
      borderColor: '#4B6F52',
      borderWidth: 5,
      borderStyle: 'ornate',
      wallRadius: 5,
      boardRadius: 18,
      wallElevation: 'medium',
      decorStyle: 'forest_flora',
      decorDensity: 65,
      trailColor: '#C58A43',
      trailOpacity: 0.45,
      trailStyle: 'footprints',
      fogColor: '#162E22',
      fogStyle: 'mist',
      fogOpacity: 0.88,
      glowEnabled: true,
      glowColor: '#FDE68A',
      glowIntensity: 50,
      ambientEffects: createAmbientEffects({
        fireflies: { enabled: true, intensity: 45 },
      }),
    },
  },
  {
    id: 'valbrume_village',
    name: 'Village de Valbrume',
    subtitle: 'Maisons d’ardoise, ruelles pavées et lanternes dorées',
    swatches: ['#334155', '#EFEAE0', '#F2B84B'],
    theme: {
      presetId: 'valbrume_village',
      playerAsset: { kind: 'svg', value: 'lantern', scale: 1 },
      goalAsset: { kind: 'svg', value: 'belfry', scale: 1.08 },
      wallStyle: 'valbrume_houses',
      wallColor: '#334155',
      wallAccentColor: '#F4C97A',
      pathStyle: 'cobble',
      pathColor: '#EFEAE0',
      pathAccentColor: '#D6CEBF',
      backgroundColor: '#E3DDD2',
      backgroundImageUrl: '',
      backgroundOpacity: 0.26,
      backgroundFit: 'cover',
      borderColor: '#7E6D5B',
      borderWidth: 5,
      borderStyle: 'double',
      wallRadius: 3,
      boardRadius: 16,
      wallElevation: 'medium',
      decorStyle: 'lanterns',
      decorDensity: 55,
      trailColor: '#C9923E',
      trailOpacity: 0.48,
      trailStyle: 'dots',
      fogColor: '#1F2937',
      fogStyle: 'mist',
      fogOpacity: 0.86,
      glowEnabled: true,
      glowColor: '#FBD38D',
      glowIntensity: 62,
      ambientEffects: createAmbientEffects({
        glowing_lanterns: { enabled: true, intensity: 45 },
        animated_mist: { enabled: true, intensity: 28 },
      }),
    },
  },
  {
    id: 'japanese_garden',
    name: 'Jardin japonais',
    subtitle: 'Bambous apaisants, pierres zen et cerisiers en fleurs',
    swatches: ['#3A6B4C', '#F7F2E9', '#F4A7B9'],
    theme: {
      presetId: 'japanese_garden',
      playerAsset: { kind: 'svg', value: 'cat', scale: 1 },
      goalAsset: { kind: 'svg', value: 'torii', scale: 1.06 },
      wallStyle: 'bamboo',
      wallColor: '#3A6B4C',
      wallAccentColor: '#F4A7B9',
      pathStyle: 'zen_sand',
      pathColor: '#F7F2E9',
      pathAccentColor: '#E3DACB',
      backgroundColor: '#F2E7E4',
      backgroundImageUrl: '',
      backgroundOpacity: 0.25,
      backgroundFit: 'cover',
      borderColor: '#B87687',
      borderWidth: 5,
      borderStyle: 'double',
      wallRadius: 4,
      boardRadius: 16,
      wallElevation: 'soft',
      decorStyle: 'sakura',
      decorDensity: 60,
      trailColor: '#E2879D',
      trailOpacity: 0.45,
      trailStyle: 'dots',
      fogColor: '#2B3E34',
      fogStyle: 'clouds',
      fogOpacity: 0.84,
      glowEnabled: true,
      glowColor: '#FBCFE8',
      glowIntensity: 40,
      ambientEffects: createAmbientEffects({
        flower_petals: { enabled: true, intensity: 46 },
      }),
    },
  },
  {
    id: 'autumn',
    name: 'Automne',
    subtitle: 'Feuilles orangées, bois chaleureux et chemins de terre',
    swatches: ['#8A4227', '#F6EBDC', '#D97724'],
    theme: {
      presetId: 'autumn',
      playerAsset: { kind: 'svg', value: 'hedgehog', scale: 1 },
      goalAsset: { kind: 'svg', value: 'chalet', scale: 1.05 },
      wallStyle: 'autumn_wood',
      wallColor: '#7A3E24',
      wallAccentColor: '#E58A3C',
      pathStyle: 'earth',
      pathColor: '#F6EBDC',
      pathAccentColor: '#E2CCA8',
      backgroundColor: '#EFE0CD',
      backgroundImageUrl: '',
      backgroundOpacity: 0.25,
      backgroundFit: 'cover',
      borderColor: '#A95D31',
      borderWidth: 5,
      borderStyle: 'ornate',
      wallRadius: 4,
      boardRadius: 16,
      wallElevation: 'medium',
      decorStyle: 'autumn_leaves',
      decorDensity: 65,
      trailColor: '#C86A28',
      trailOpacity: 0.45,
      trailStyle: 'footprints',
      fogColor: '#3E2216',
      fogStyle: 'parchment',
      fogOpacity: 0.86,
      glowEnabled: true,
      glowColor: '#FBBF24',
      glowIntensity: 48,
      ambientEffects: createAmbientEffects({
        falling_leaves: { enabled: true, intensity: 48 },
      }),
    },
  },
  {
    id: 'christmas',
    name: 'Noël',
    subtitle: 'Sapins profonds, guirlandes lumineuses et neige douce',
    swatches: ['#1D3B31', '#FAF6EE', '#B82E3D'],
    theme: {
      presetId: 'christmas',
      playerAsset: { kind: 'svg', value: 'gift', scale: 1 },
      goalAsset: { kind: 'svg', value: 'christmas_tree', scale: 1.08 },
      wallStyle: 'christmas_pine',
      wallColor: '#1D3B31',
      wallAccentColor: '#F3D27A',
      pathStyle: 'snow',
      pathColor: '#FAF6EE',
      pathAccentColor: '#E9DFCB',
      backgroundColor: '#EFE6D5',
      backgroundImageUrl: '',
      backgroundOpacity: 0.25,
      backgroundFit: 'cover',
      borderColor: '#B82E3D',
      borderWidth: 6,
      borderStyle: 'ornate',
      wallRadius: 4,
      boardRadius: 18,
      wallElevation: 'medium',
      decorStyle: 'christmas_lights',
      decorDensity: 68,
      trailColor: '#C99A3B',
      trailOpacity: 0.46,
      trailStyle: 'glow',
      fogColor: '#152A22',
      fogStyle: 'mist',
      fogOpacity: 0.86,
      glowEnabled: true,
      glowColor: '#F3D27A',
      glowIntensity: 62,
      ambientEffects: createAmbientEffects({
        snow: { enabled: true, intensity: 45 },
        glowing_lanterns: { enabled: true, intensity: 35 },
      }),
    },
  },
  {
    id: 'starry_night',
    name: 'Nuit étoilée',
    subtitle: 'Bleu profond, constellations et touches dorées',
    swatches: ['#17213D', '#E8EEF9', '#F3D27A'],
    theme: {
      presetId: 'starry_night',
      playerAsset: { kind: 'svg', value: 'owl', scale: 1 },
      goalAsset: { kind: 'svg', value: 'moon', scale: 1.05 },
      wallStyle: 'starry_indigo',
      wallColor: '#17213D',
      wallAccentColor: '#F3D27A',
      pathStyle: 'clean',
      pathColor: '#E9EEF9',
      pathAccentColor: '#CBD5EC',
      backgroundColor: '#1E2A4A',
      backgroundImageUrl: '',
      backgroundOpacity: 0.3,
      backgroundFit: 'cover',
      borderColor: '#C9A44B',
      borderWidth: 5,
      borderStyle: 'ornate',
      wallRadius: 4,
      boardRadius: 16,
      wallElevation: 'medium',
      decorStyle: 'stars',
      decorDensity: 70,
      trailColor: '#6366F1',
      trailOpacity: 0.4,
      trailStyle: 'glow',
      fogColor: '#0E1529',
      fogStyle: 'night',
      fogOpacity: 0.92,
      glowEnabled: true,
      glowColor: '#FDE68A',
      glowIntensity: 70,
      ambientEffects: createAmbientEffects({
        twinkling_stars: { enabled: true, intensity: 60 },
      }),
    },
  },
  {
    id: 'library',
    name: 'Bibliothèque',
    subtitle: 'Étagères de livres reliés et parquet chaleureux',
    swatches: ['#5B3724', '#F5E8D3', '#C99A3B'],
    theme: {
      presetId: 'library',
      playerAsset: { kind: 'svg', value: 'candle', scale: 1 },
      goalAsset: { kind: 'svg', value: 'book', scale: 1.04 },
      wallStyle: 'bookshelf',
      wallColor: '#5B3724',
      wallAccentColor: '#C99A3B',
      pathStyle: 'parquet',
      pathColor: '#F5E8D3',
      pathAccentColor: '#DFC9A6',
      backgroundColor: '#E7D8C3',
      backgroundImageUrl: '',
      backgroundOpacity: 0.25,
      backgroundFit: 'cover',
      borderColor: '#7A4E31',
      borderWidth: 6,
      borderStyle: 'double',
      wallRadius: 3,
      boardRadius: 14,
      wallElevation: 'medium',
      decorStyle: 'books_candles',
      decorDensity: 60,
      trailColor: '#9E3340',
      trailOpacity: 0.42,
      trailStyle: 'dots',
      fogColor: '#2D1B12',
      fogStyle: 'parchment',
      fogOpacity: 0.88,
      glowEnabled: true,
      glowColor: '#FBD38D',
      glowIntensity: 58,
      ambientEffects: createAmbientEffects({
        glowing_lanterns: { enabled: true, intensity: 35 },
      }),
    },
  },
  {
    id: 'creative_studio',
    name: 'Atelier créatif',
    subtitle: 'Papeterie douce, crayons et carnet aquarelle',
    swatches: ['#6B4E68', '#FFFBF5', '#E8A5B5'],
    theme: {
      presetId: 'creative_studio',
      playerAsset: { kind: 'svg', value: 'quill', scale: 1 },
      goalAsset: { kind: 'svg', value: 'palette', scale: 1.06 },
      wallStyle: 'stationery',
      wallColor: '#6B4E68',
      wallAccentColor: '#F2B8C6',
      pathStyle: 'dot_grid',
      pathColor: '#FFFBF5',
      pathAccentColor: '#E5D5DF',
      backgroundColor: '#F7EFF3',
      backgroundImageUrl: '',
      backgroundOpacity: 0.25,
      backgroundFit: 'cover',
      borderColor: '#C58CA0',
      borderWidth: 5,
      borderStyle: 'double',
      wallRadius: 5,
      boardRadius: 18,
      wallElevation: 'soft',
      decorStyle: 'stationery_doodles',
      decorDensity: 55,
      trailColor: '#C87893',
      trailOpacity: 0.45,
      trailStyle: 'line',
      fogColor: '#3C2B3B',
      fogStyle: 'clouds',
      fogOpacity: 0.82,
      glowEnabled: true,
      glowColor: '#FDE2E8',
      glowIntensity: 38,
      ambientEffects: createAmbientEffects({
        twinkling_stars: { enabled: true, intensity: 30 },
      }),
    },
  },
  {
    id: 'seaside',
    name: 'Bord de mer',
    subtitle: 'Sable doré, rochers côtiers et coquillages',
    swatches: ['#35687B', '#FBF3E4', '#72B2C2'],
    theme: {
      presetId: 'seaside',
      playerAsset: { kind: 'svg', value: 'shell', scale: 1 },
      goalAsset: { kind: 'svg', value: 'lighthouse', scale: 1.08 },
      wallStyle: 'coastal_rock',
      wallColor: '#35687B',
      wallAccentColor: '#9ED2DF',
      pathStyle: 'sand_shells',
      pathColor: '#FBF3E4',
      pathAccentColor: '#E8D9BE',
      backgroundColor: '#E2F0F4',
      backgroundImageUrl: '',
      backgroundOpacity: 0.26,
      backgroundFit: 'cover',
      borderColor: '#5B93A8',
      borderWidth: 5,
      borderStyle: 'solid',
      wallRadius: 6,
      boardRadius: 18,
      wallElevation: 'soft',
      decorStyle: 'seashells',
      decorDensity: 58,
      trailColor: '#4895AC',
      trailOpacity: 0.42,
      trailStyle: 'footprints',
      fogColor: '#1E404E',
      fogStyle: 'mist',
      fogOpacity: 0.84,
      glowEnabled: true,
      glowColor: '#BAE6FD',
      glowIntensity: 42,
      ambientEffects: createAmbientEffects({
        animated_mist: { enabled: true, intensity: 32 },
      }),
    },
  },
  {
    id: 'mysterious_castle',
    name: 'Château mystérieux',
    subtitle: 'Murs de pierre, bougies vacillantes et passages anciens',
    swatches: ['#3A374C', '#ECE9F1', '#D69E4B'],
    theme: {
      presetId: 'mysterious_castle',
      playerAsset: { kind: 'svg', value: 'key', scale: 1 },
      goalAsset: { kind: 'svg', value: 'castle', scale: 1.08 },
      wallStyle: 'castle_stone',
      wallColor: '#3A374C',
      wallAccentColor: '#9E96B5',
      pathStyle: 'flagstone',
      pathColor: '#ECE9F1',
      pathAccentColor: '#D4CFE0',
      backgroundColor: '#D9D4E3',
      backgroundImageUrl: '',
      backgroundOpacity: 0.28,
      backgroundFit: 'cover',
      borderColor: '#5A5270',
      borderWidth: 6,
      borderStyle: 'ornate',
      wallRadius: 2,
      boardRadius: 14,
      wallElevation: 'deep',
      decorStyle: 'torches',
      decorDensity: 55,
      trailColor: '#8B5CF6',
      trailOpacity: 0.38,
      trailStyle: 'glow',
      fogColor: '#1C1A29',
      fogStyle: 'night',
      fogOpacity: 0.92,
      glowEnabled: true,
      glowColor: '#F59E0B',
      glowIntensity: 60,
      ambientEffects: createAmbientEffects({
        animated_mist: { enabled: true, intensity: 40 },
        glowing_lanterns: { enabled: true, intensity: 42 },
      }),
    },
  },
  {
    id: 'pastel_kawaii',
    name: 'Pastel kawaii',
    subtitle: 'Couleurs douces, illustrations délicates et ambiance cocon',
    swatches: ['#A86E7F', '#FFF9FA', '#F4C2CF'],
    theme: {
      presetId: 'pastel_kawaii',
      playerAsset: { kind: 'svg', value: 'rabbit', scale: 1 },
      goalAsset: { kind: 'svg', value: 'teacup', scale: 1.05 },
      wallStyle: 'pastel_blocks',
      wallColor: '#A86E7F',
      wallAccentColor: '#F4C2CF',
      pathStyle: 'pastel_tile',
      pathColor: '#FFF9FA',
      pathAccentColor: '#F6E4E9',
      backgroundColor: '#FBEFF2',
      backgroundImageUrl: '',
      backgroundOpacity: 0.24,
      backgroundFit: 'cover',
      borderColor: '#D999AB',
      borderWidth: 5,
      borderStyle: 'ornate',
      wallRadius: 7,
      boardRadius: 22,
      wallElevation: 'soft',
      decorStyle: 'pastel_hearts',
      decorDensity: 55,
      trailColor: '#E08FA4',
      trailOpacity: 0.45,
      trailStyle: 'dots',
      fogColor: '#5B3945',
      fogStyle: 'clouds',
      fogOpacity: 0.82,
      glowEnabled: true,
      glowColor: '#FBCFE8',
      glowIntensity: 48,
      ambientEffects: createAmbientEffects({
        flower_petals: { enabled: true, intensity: 38 },
      }),
    },
  },
];

export function getMazeThemePreset(
  presetId?: string
): MazeThemePresetDef | undefined {
  if (!presetId) return undefined;
  return MAZE_THEME_PRESETS.find((p) => p.id === presetId);
}

// ============================================================================
// LEGACY EMOJI -> LOCAL KAWAII SVG AUTOMATIC CONVERSION
// ============================================================================

export const LEGACY_EMOJI_TO_MAZE_SVG: Record<string, string> = {
  // Envelopes & mail
  '✉️': 'silver_envelope',
  '✉': 'silver_envelope',
  '💌': 'silver_envelope',
  '📩': 'silver_envelope',
  '📨': 'silver_envelope',
  '📮': 'silver_envelope',
  'envelope': 'silver_envelope',
  // Belfry / Towers / Castles / Architecture
  '🗼': 'belfry',
  '🕰️': 'belfry',
  '🕰': 'belfry',
  '🔔': 'bell',
  '⛪': 'belfry',
  '🏰': 'castle',
  '🏯': 'castle',
  '🏡': 'house',
  '🏠': 'house',
  '🏘️': 'house',
  '🏕️': 'chalet',
  '🛖': 'chalet',
  '⛩️': 'torii',
  '⛩': 'torii',
  // Animals
  '🦊': 'fox',
  '🐱': 'cat',
  '🐈': 'cat',
  '🐰': 'rabbit',
  '🐇': 'rabbit',
  'bunny': 'rabbit',
  '🦉': 'owl',
  '🐧': 'penguin',
  '🦔': 'hedgehog',
  '🦋': 'butterfly',
  '🐻': 'fox',
  '🐼': 'cat',
  '🦌': 'fox',
  '🐝': 'butterfly',
  '🐞': 'mushroom',
  // Winter & Christmas
  '🎄': 'christmas_tree',
  '🌲': 'christmas_tree',
  '🌳': 'christmas_tree',
  'pine_tree': 'christmas_tree',
  'pine': 'christmas_tree',
  '🎁': 'gift',
  '❄️': 'snowflake',
  '❄': 'snowflake',
  '☃️': 'snowman',
  '⛄': 'snowman',
  // Nature & Seasons
  '🌸': 'sakura',
  '🌺': 'sakura',
  '🌷': 'flower',
  '🌼': 'flower',
  '🌻': 'flower',
  '🍁': 'maple_leaf',
  '🍂': 'maple_leaf',
  '🍃': 'maple_leaf',
  '🍀': 'clover',
  '🍄': 'mushroom',
  '🌰': 'acorn',
  '🐚': 'shell',
  // Celestial & Magic
  '⭐': 'star',
  '🌟': 'star',
  '✨': 'star',
  '🌙': 'moon',
  '🌛': 'moon',
  '🌜': 'moon',
  '☀️': 'star',
  '🔮': 'crystal_ball',
  '💎': 'gem',
  '👑': 'crown',
  // Objects & Cozy
  '🏮': 'lantern',
  '🕯️': 'candle',
  '🕯': 'candle',
  '🧭': 'compass',
  '🔑': 'key',
  '🗝️': 'key',
  '📚': 'book',
  '📖': 'book',
  '📜': 'book',
  '🪶': 'quill',
  '✏️': 'quill',
  '🖊️': 'quill',
  '🎨': 'palette',
  '☕': 'teacup',
  '🍵': 'teacup',
  'mug': 'teacup',
  'cup': 'teacup',
  '🧁': 'cupcake',
  '🍰': 'cupcake',
  '❤️': 'heart',
  '💖': 'heart',
  '💗': 'heart',
};

export function convertLegacyEmojiToMazeSvgId(
  rawValue?: string,
  fallbackId = 'silver_envelope'
): string {
  const trimmed = String(rawValue || '').trim();
  if (!trimmed) return fallbackId;
  if (LEGACY_EMOJI_TO_MAZE_SVG[trimmed]) {
    return LEGACY_EMOJI_TO_MAZE_SVG[trimmed];
  }
  // Strip Unicode variation selector-16 (\uFE0F) and retry
  const stripped = trimmed.replace(/\uFE0F/g, '');
  if (LEGACY_EMOJI_TO_MAZE_SVG[stripped]) {
    return LEGACY_EMOJI_TO_MAZE_SVG[stripped];
  }
  const lower = trimmed.toLowerCase();
  if (LEGACY_EMOJI_TO_MAZE_SVG[lower]) {
    return LEGACY_EMOJI_TO_MAZE_SVG[lower];
  }
  return fallbackId;
}

// ============================================================================
// PERSONAL THEME LIBRARY (SAVE, DUPLICATE, EDIT, REUSE, IMPORT/EXPORT JSON)
// ============================================================================

export interface SavedCustomMazeTheme {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  theme: MazeThemeConfig;
}

export type CustomSavedMazeTheme = SavedCustomMazeTheme;

const CUSTOM_THEMES_STORAGE_KEY = 'sk_maze_custom_themes_v1';

export function loadCustomMazeThemes(): SavedCustomMazeTheme[] {
  try {
    const raw = localStorage.getItem(CUSTOM_THEMES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        item.theme &&
        typeof item.theme === 'object'
    );
  } catch {
    return [];
  }
}

export function saveCustomMazeThemes(themes: SavedCustomMazeTheme[]): void {
  try {
    localStorage.setItem(CUSTOM_THEMES_STORAGE_KEY, JSON.stringify(themes));
  } catch {
    // ignore quota errors
  }
}

export function exportMazeThemesToJson(themes: SavedCustomMazeTheme[]): string {
  return JSON.stringify(
    {
      format: 'sticky_kawaii_maze_themes_v1',
      exportedAt: new Date().toISOString(),
      themes,
    },
    null,
    2
  );
}

export function parseImportedMazeThemesJson(
  jsonText: string
): SavedCustomMazeTheme[] {
  const parsed = JSON.parse(jsonText);
  const now = Date.now();
  const list = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.themes)
    ? parsed.themes
    : parsed?.theme && typeof parsed.theme === 'object'
    ? [parsed]
    : parsed?.wallColor && parsed?.pathColor
    ? [{ name: parsed.name || 'Thème importé', theme: parsed }]
    : [];

  return list
    .filter((entry: any) => entry && entry.theme && typeof entry.theme === 'object')
    .map((entry: any, idx: number) => ({
      id:
        typeof entry.id === 'string' && entry.id.trim()
          ? entry.id.trim()
          : `custom_theme_${now}_${idx}`,
      name:
        typeof entry.name === 'string' && entry.name.trim()
          ? entry.name.trim()
          : `Thème personnalisé ${idx + 1}`,
      createdAt: Number(entry.createdAt) || now,
      updatedAt: now,
      theme: entry.theme as MazeThemeConfig,
    }));
}
