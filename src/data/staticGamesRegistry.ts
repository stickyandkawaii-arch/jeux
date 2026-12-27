import { GameCategory, GameItem } from '../types';

export interface StaticGameDefinition {
  /** Identifiant unique préfixé par "static-" (ne sera jamais écrit dans Firebase). */
  id: string;
  /** Titre affiché sur la carte classique du Salon. */
  title: string;
  /** Description courte recherchable dans le Salon. */
  description: string;
  /** Catégorie utilisée par les filtres du Salon. */
  category: GameCategory;
  /** Code court recherchable (facultatif). */
  shortCode: string;
  /** Chemin statique local sous /public (chargé uniquement au clic). */
  src: string;
  /** Libellé du type affiché dans l'en-tête de la carte. */
  badgeLabel?: string;
  /** Sous-titre affiché dans la vignette de la carte. */
  subtitle?: string;
  /** Icône emoji / symbole affichée dans la vignette de la carte. */
  icon?: string;
  /** Couleur d'accent (thème Valbrume). */
  themeColor?: string;
  /** Date de référence utilisée uniquement pour l'ordre d'affichage. */
  createdAt: number;
  /** Collection facultative (recherchable dans le Salon). */
  collection?: string;
}

/**
 * Registre central des jeux 100 % statiques et locaux du Salon.
 * Pour ajouter un nouveau jeu statique :
 * 1) Dépose son fichier HTML autonome dans /public/...
 * 2) Ajoute une seule entrée dans ce tableau.
 *
 * Ces jeux ne sont jamais enregistrés dans Firebase, shared_games.json,
 * les sauvegardes cloud, les favoris ou le classement.
 */
export const STATIC_GAMES_CATALOG: StaticGameDefinition[] = [
  {
    id: 'static-atelier-beffroi',
    title: 'Le mécanisme du beffroi',
    description: 'Synchronise les aiguilles des roues couplées.',
    category: 'Logique',
    shortCode: 'BEFFROI',
    src: '/ateliers/beffroi.html',
    badgeLabel: 'Atelier de Valbrume',
    subtitle: '4 niveaux · Rouages',
    icon: '🕰️',
    themeColor: '#245650',
    collection: 'Les ateliers de Valbrume',
    createdAt: 1798362100001,
  },
  {
    id: 'static-atelier-gare',
    title: 'Le chef de gare',
    description: 'Règle les voies et évite les collisions.',
    category: 'Logique',
    shortCode: 'GARE',
    src: '/ateliers/gare.html',
    badgeLabel: 'Atelier de Valbrume',
    subtitle: '4 niveaux · Aiguillages',
    icon: '🚂',
    themeColor: '#245650',
    collection: 'Les ateliers de Valbrume',
    createdAt: 1798362100002,
  },
  {
    id: 'static-atelier-reserve',
    title: 'La réserve de la papeterie',
    description: 'Range les cartons sans bloquer le passage.',
    category: 'Logique',
    shortCode: 'RESERVE',
    src: '/ateliers/reserve.html',
    badgeLabel: 'Atelier de Valbrume',
    subtitle: '4 niveaux · Entrepôt',
    icon: '📦',
    themeColor: '#245650',
    collection: 'Les ateliers de Valbrume',
    createdAt: 1798362100003,
  },
  {
    id: 'vb-statique-lumieres',
    title: 'Les lumières de Valbrume',
    description: 'Illumine toute la façade en inversant les fenêtres voisines.',
    category: 'Logique',
    shortCode: 'LUMIERES',
    src: '/ateliers/lumieres.html',
    badgeLabel: 'Atelier de Valbrume',
    subtitle: '4 niveaux · Façade',
    icon: '💡',
    themeColor: '#245650',
    collection: 'Les ateliers de Valbrume',
    createdAt: 1798362100004,
  },
  {
    id: 'vb-statique-jardin',
    title: 'Le jardin municipal',
    description: 'Place les arbres sans qu’ils se touchent. Une seule plantation possible par grille.',
    category: 'Logique',
    shortCode: 'JARDIN',
    src: '/ateliers/jardin.html',
    badgeLabel: 'Atelier de Valbrume',
    subtitle: '4 niveaux · Parcelles',
    icon: '🌲',
    themeColor: '#245650',
    collection: 'Les ateliers de Valbrume',
    createdAt: 1798362100005,
  },
  {
    id: 'vb-statique-vitraux',
    title: 'Les vitraux de Valbrume',
    description: 'Fais pivoter les fragments pour raccorder les symboles du vitrail.',
    category: 'Logique',
    shortCode: 'VITRAUX',
    src: '/ateliers/vitraux.html',
    badgeLabel: 'Atelier de Valbrume',
    subtitle: '4 niveaux · Rosace',
    icon: '🔷',
    themeColor: '#245650',
    collection: 'Les ateliers de Valbrume',
    createdAt: 1798362100006,
  },
  {
    id: 'static-post-croises',
    title: 'Mots croisés',
    description: 'Choisis une définition ou une case, puis saisis le mot entier.',
    category: 'Mots',
    shortCode: 'CROISES',
    src: '/ateliers/post-mots.html?jeu=croises',
    badgeLabel: 'Valbrume Post',
    subtitle: '4 niveaux · 4 thèmes',
    icon: '✏️',
    themeColor: '#833e50',
    collection: 'Valbrume Post',
    createdAt: 1798362100007,
  },
  {
    id: 'static-post-meles',
    title: 'Mots mêlés',
    description: 'Touche la première puis la dernière lettre de chaque mot caché.',
    category: 'Mots',
    shortCode: 'MELES',
    src: '/ateliers/post-mots.html?jeu=meles',
    badgeLabel: 'Valbrume Post',
    subtitle: '4 niveaux · 4 thèmes',
    icon: '🔍',
    themeColor: '#245f59',
    collection: 'Valbrume Post',
    createdAt: 1798362100008,
  },
  {
    id: 'static-post-mystere',
    title: 'Le mot mystère',
    description: 'Retrouve cinq mots grâce aux définitions avant que les pétales ne tombent.',
    category: 'Mots',
    shortCode: 'MYSTERE',
    src: '/ateliers/post-mots.html?jeu=mystere',
    badgeLabel: 'Valbrume Post',
    subtitle: '4 niveaux · 4 thèmes',
    icon: '🌸',
    themeColor: '#674a79',
    collection: 'Valbrume Post',
    createdAt: 1798362100009,
  },
  {
    id: 'vb-collection-timbres',
    title: 'Les timbres de Valbrume',
    description: 'Retourne les timbres pour réunir les paires.',
    category: 'Mémoire',
    shortCode: 'TIMBRES',
    src: '/ateliers/collection.html?jeu=timbres',
    badgeLabel: 'Les trésors de Valbrume',
    subtitle: '4 niveaux · Paires',
    icon: '📮',
    themeColor: '#813d55',
    collection: 'Les trésors de Valbrume',
    createdAt: 1798362100010,
  },
  {
    id: 'vb-collection-cartes',
    title: 'Cartes postales en morceaux',
    description: 'Échange deux fragments pour reconstituer le village.',
    category: 'Observation',
    shortCode: 'CARTES',
    src: '/ateliers/collection.html?jeu=cartes',
    badgeLabel: 'Les trésors de Valbrume',
    subtitle: '4 niveaux · Puzzle',
    icon: '🖼️',
    themeColor: '#384d78',
    collection: 'Les trésors de Valbrume',
    createdAt: 1798362100011,
  },
  {
    id: 'vb-collection-boutons',
    title: 'Le solitaire de la mercerie',
    description: 'Fais sauter les boutons pour n’en garder qu’un.',
    category: 'Logique',
    shortCode: 'BOUTONS',
    src: '/ateliers/collection.html?jeu=boutons',
    badgeLabel: 'Les trésors de Valbrume',
    subtitle: '4 niveaux · Solitaire',
    icon: '🧵',
    themeColor: '#286058',
    collection: 'Les trésors de Valbrume',
    createdAt: 1798362100012,
  },
];

export const STATIC_GAME_ITEMS: GameItem[] = STATIC_GAMES_CATALOG.map((def) => ({
  id: def.id,
  shortCode: def.shortCode,
  title: def.title,
  description: def.description,
  gameType: 'static_local',
  category: def.category,
  creatorName: 'Sticky & Kawaii',
  themeColor: def.themeColor || '#245650',
  accessType: 'public',
  isClubGame: false,
  isDraft: false,
  visibility: 'individual',
  createdAt: def.createdAt,
  data: {
    isStaticLocal: true,
    staticSrc: def.src,
    staticSubtitle: def.subtitle || 'Jeu local · 4 niveaux',
    staticIcon: def.icon || '🎮',
    staticBadgeLabel: def.badgeLabel || 'Jeu local',
    staticCollection: def.collection || '',
  },
  settings: {
    allowRetry: true,
    showLeaderboard: false,
  },
}));

export type AtelierVisualKey =
  | 'vitraux'
  | 'jardin'
  | 'lumieres'
  | 'reserve'
  | 'gare'
  | 'beffroi'
  | 'fenetres'
  | 'croises'
  | 'meles'
  | 'mystere'
  | 'timbres'
  | 'cartes'
  | 'boutons';

/** Association par identifiant stable vers la clé visuelle de CarteAtelier. */
export const STATIC_GAME_VISUAL_BY_ID: Record<string, AtelierVisualKey> = {
  'static-atelier-beffroi': 'beffroi',
  'static-atelier-gare': 'gare',
  'static-atelier-reserve': 'reserve',
  'vb-statique-lumieres': 'lumieres',
  'vb-statique-jardin': 'jardin',
  'vb-statique-vitraux': 'vitraux',
  'static-atelier-fenetres': 'fenetres',
  'vb-statique-fenetres': 'fenetres',
  'static-post-croises': 'croises',
  'static-post-meles': 'meles',
  'static-post-mystere': 'mystere',
  'vb-collection-timbres': 'timbres',
  'vb-collection-cartes': 'cartes',
  'vb-collection-boutons': 'boutons',
};

export function getStaticGameVisualKey(game?: Partial<GameItem> | null): AtelierVisualKey | null {
  if (!game?.id) return null;
  return STATIC_GAME_VISUAL_BY_ID[String(game.id)] || null;
}

export function isStaticLocalGame(game?: Partial<GameItem> | null): boolean {
  if (!game) return false;
  const id = String(game.id || '');
  return (
    game.gameType === 'static_local' ||
    Boolean((game.data as any)?.isStaticLocal) ||
    id.startsWith('static-') ||
    id.startsWith('vb-statique-') ||
    id.startsWith('vb-collection-')
  );
}

export function getStaticGameSrc(game?: Partial<GameItem> | null): string | null {
  if (!game) return null;
  const src = (game.data as any)?.staticSrc;
  if (typeof src === 'string' && src.startsWith('/')) return src;
  const match = STATIC_GAMES_CATALOG.find((def) => def.id === game.id);
  return match ? match.src : null;
}

export function matchesStaticGameSearch(game: GameItem, queryLower: string): boolean {
  if (!queryLower) return true;
  const d = (game.data || {}) as Record<string, any>;
  return (
    game.title.toLowerCase().includes(queryLower) ||
    (game.description || '').toLowerCase().includes(queryLower) ||
    (game.shortCode || '').toLowerCase().includes(queryLower) ||
    String(d.staticBadgeLabel || '').toLowerCase().includes(queryLower) ||
    String(d.staticCollection || '').toLowerCase().includes(queryLower) ||
    String(d.staticSubtitle || '').toLowerCase().includes(queryLower)
  );
}
