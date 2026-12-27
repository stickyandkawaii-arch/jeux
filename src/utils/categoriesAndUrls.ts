import { GameItem, GameCategory, GameType } from '../types';
import { auth } from '../firebase';

export function isAdminEmail(email?: string | null): boolean {
  let target = email || (typeof window !== 'undefined' ? auth.currentUser?.email : null);
  if (!target && typeof window !== 'undefined') {
    try {
      target = localStorage.getItem('gazette_user_email');
    } catch {}
  }
  if (!target) return false;
  const clean = target.toLowerCase().trim();
  return clean === 'stickyandkawaii@gmail.com' || clean === 'gruyere59@gmail.com';
}

export function getGameCategory(game: GameItem): GameCategory {
  if (game.category) return game.category;
  
  const typeMap: Record<GameType, GameCategory> = {
    wordsearch: 'Mots',
    crossword: 'Mots',
    hangman: 'Mots',
    scramble: 'Mots',
    cryptogram: 'Mots',
    coded_phrase: 'Mots',
    typing: 'Mots',
    acrostic: 'Mots',
    phrase: 'Mots',
    strands: 'Mots',
    text_ajoure: 'Mots',

    memory: 'Mémoire',
    flashcards: 'Mémoire',
    association: 'Mémoire',

    slidingpuzzle: 'Logique',
    logigramme: 'Logique',
    nonogram: 'Logique',
    takuzu: 'Logique',
    kakuro: 'Logique',
    secret_code: 'Logique',
    maze: 'Logique',
    odd_one_out: 'Logique',
    sudoku: 'Logique',
    mathpuzzle: 'Logique',
    sorting: 'Logique',
    decomposer: 'Logique',
    spot_difference: 'Logique',
    hidden_objects: 'Logique',
    digital_lock: 'Logique',
    treasure_hunt: 'Logique',
    fortune_wheel: 'Logique',
    bingo: 'Logique',
    logical_sequence: 'Logique',
    battleship: 'Logique',
    magic_square: 'Logique',
    hitori: 'Logique',
    futoshiki: 'Logique',
    hashi: 'Logique',
    slitherlink: 'Logique',
    shadow_match: 'Logique',
    fenetres: 'Logique',
    static_local: 'Logique',

    quiz: 'Quiz',
    categorization: 'Quiz',
    maze_quiz: 'Quiz',
    true_false: 'Quiz',
    who_am_i: 'Quiz',
  };

  return typeMap[game.gameType] || 'Quiz';
}

export function getGameTypeLabel(type?: string | null): string {
  switch (type) {
    case 'wordsearch':
      return 'Mots mêlés';
    case 'quiz':
      return 'Quiz';
    case 'hangman':
      return 'Le Pendu';
    case 'crossword':
      return 'Mots croisés';
    case 'scramble':
      return 'Mots brouillés';
    case 'memory':
      return 'Mémoire';
    case 'flashcards':
      return 'Cartes éclair';
    case 'slidingpuzzle':
      return 'Puzzle coulissant';
    case 'nonogram':
      return 'Nonogramme';
    case 'takuzu':
      return 'Takuzu';
    case 'kakuro':
      return 'Kakuro';
    case 'secret_code':
      return 'Code secret';
    case 'digital_lock':
      return 'Cadenas numérique';
    case 'maze':
      return 'Labyrinthe';
    case 'maze_quiz':
      return 'Labyrinthe Quiz';
    case 'odd_one_out':
      return 'Trouver l’intrus';
    case 'hidden_objects':
      return 'Cherche & trouve';
    case 'sudoku':
      return 'Sudoku';
    case 'spot_difference':
      return 'Jeu des différences';
    case 'coded_phrase':
    case 'phrase':
      return 'Phrase codée';
    case 'text_ajoure':
      return 'Texte ajouré';
    case 'cryptogram':
      return 'Cryptogramme';
    case 'logical_sequence':
      return 'Suite logique';
    case 'true_false':
      return 'Vrai ou Faux';
    case 'who_am_i':
      return 'Qui suis-je ?';
    case 'association':
      return 'Association';
    case 'categorization':
      return 'Catégorisation';
    case 'sorting':
      return 'Tri';
    case 'mathpuzzle':
      return 'Calcul mystère';
    case 'decomposer':
      return 'Décomposition';
    case 'acrostic':
      return 'Acrostiche';
    case 'strands':
      return 'Fils de mots';
    case 'typing':
      return 'Frappe rapide';
    case 'bingo':
      return 'Bingo';
    case 'fortune_wheel':
      return 'Roue de la fortune';
    case 'treasure_hunt':
      return 'Chasse au trésor';
    case 'battleship':
      return 'Bataille navale';
    case 'magic_square':
      return 'Carré magique';
    case 'hitori':
      return 'Hitori';
    case 'futoshiki':
      return 'Futoshiki';
    case 'hashi':
      return 'Hashi (Ponts)';
    case 'slitherlink':
      return 'Slitherlink';
    case 'shadow_match':
      return 'Jeu des ombres';
    case 'logigramme':
      return 'Logigramme';
    case 'fenetres':
      return 'Les fenêtres de Valbrume';
    case 'static_local':
      return 'Jeu local';
    default:
      return type || 'Jeu interactif';
  }
}

export function getGameShortCode(game: GameItem): string {
  if (game.shortCode) return game.shortCode;
  return game.id.replace('game-', '').slice(0, 6);
}

export const DEFAULT_PUBLIC_DOMAIN = 'https://stickyandkawaii.eu/';
const CLOUD_FALLBACK_SENTINEL = '__CLOUD__';
const DOMAIN_MIGRATION_KEY = 'gazette_domain_default_v3';

export function getCustomDomain(): string {
  try {
    if (!localStorage.getItem(DOMAIN_MIGRATION_KEY)) {
      localStorage.setItem(DOMAIN_MIGRATION_KEY, '1');
      const oldSaved = localStorage.getItem('gazette_custom_domain');
      if (
        oldSaved === CLOUD_FALLBACK_SENTINEL ||
        oldSaved === 'https://jeux.stickyandkawaii.eu/' ||
        oldSaved === 'https://jeux.stickyandkawaii.eu' ||
        (oldSaved && oldSaved.includes('run.app'))
      ) {
        localStorage.removeItem('gazette_custom_domain');
      }
    }
    const saved = localStorage.getItem('gazette_custom_domain');
    if (saved === CLOUD_FALLBACK_SENTINEL) return '';
    if (saved && saved.trim()) return saved.trim();
  } catch (e) {}
  return DEFAULT_PUBLIC_DOMAIN;
}

export function setCustomDomain(domain: string) {
  try {
    localStorage.setItem(DOMAIN_MIGRATION_KEY, '1');
    if (domain === CLOUD_FALLBACK_SENTINEL) {
      localStorage.setItem('gazette_custom_domain', CLOUD_FALLBACK_SENTINEL);
    } else if (!domain || !domain.trim()) {
      localStorage.removeItem('gazette_custom_domain');
    } else {
      let clean = domain.trim();
      if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
        clean = `https://${clean}`;
      }
      if (!clean.endsWith('/')) {
        clean = `${clean}/`;
      }
      localStorage.setItem('gazette_custom_domain', clean);
    }
  } catch (e) {}
}

export function getPublicBaseUrl(): string {
  const custom = getCustomDomain();
  if (custom) return custom;

  if (typeof window === 'undefined') return DEFAULT_PUBLIC_DOMAIN;
  let origin = window.location.origin;
  // CRITICAL: ais-dev- is Google's private dev iframe that forces Google OAuth login on external users.
  // ais-pre- (or deployed Cloud Run / custom domain) is the public endpoint open to everyone without login!
  if (origin.includes('ais-dev-')) {
    origin = origin.replace('ais-dev-', 'ais-pre-');
  }
  const path = window.location.pathname || '/';
  return `${origin}${path.endsWith('/') ? path : path + '/'}`;
}

export function encodeGamePayload(game: GameItem): string {
  try {
    let safeData = game.data;
    if (game.data?.imageUrl && game.data.imageUrl.startsWith('data:image/') && game.data.imageUrl.length > 3000) {
      safeData = { ...game.data, imageUrl: undefined };
    }
    const compact = {
      t: game.title,
      d: game.description,
      gt: game.gameType,
      c: game.category,
      cr: game.creatorName,
      tc: game.themeColor,
      ca: game.createdAt,
      da: safeData,
      st: game.settings
    };
    return encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(compact)))));
  } catch (e) {
    return '';
  }
}

export function getGameShortUrl(game: GameItem): string {
  const shortCode = encodeURIComponent(getGameShortCode(game));
  if (game.id === 'game-178868' || shortCode === '178868' || game.id.startsWith('sample-')) {
    return `${getPublicBaseUrl()}jeu/${shortCode}`;
  }
  const payload = encodeGamePayload(game);
  if (payload && payload.length < 2500) {
    return `${getPublicBaseUrl()}jeu/${shortCode}?p=${payload}`;
  }
  return `${getPublicBaseUrl()}jeu/${shortCode}`;
}

export function getGameAppUrl(game: GameItem): string {
  return getGameShortUrl(game);
}

export function getImageShortUrl(shortId: string): string {
  return `${getPublicBaseUrl()}img/${encodeURIComponent(shortId)}`;
}

export function getImageAppUrl(shortId: string): string {
  return `${getPublicBaseUrl()}img/${encodeURIComponent(shortId)}`;
}

export function getCustomSlugs(): Record<string, string> {
  try {
    const saved = localStorage.getItem('gazette_custom_slugs');
    if (saved) return JSON.parse(saved);
  } catch (e) {}
  return {};
}

export function saveCustomSlug(slug: string, targetCodeOrPayload: string) {
  try {
    const slugs = getCustomSlugs();
    const cleanSlug = slug.toLowerCase().trim().replace(/[^a-z0-9_-]/g, '-');
    if (cleanSlug) {
      slugs[cleanSlug] = targetCodeOrPayload;
      localStorage.setItem('gazette_custom_slugs', JSON.stringify(slugs));
    }
  } catch (e) {}
}

export function removeCustomSlug(slug: string) {
  try {
    const slugs = getCustomSlugs();
    delete slugs[slug.toLowerCase().trim()];
    localStorage.setItem('gazette_custom_slugs', JSON.stringify(slugs));
  } catch (e) {}
}

export function generateShortId(prefix: string = ''): string {
  const chars = '23456789abcdefghjkmnpqrstuvwxyz';
  let str = '';
  for (let i = 0; i < 5; i++) {
    str += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return prefix ? `${prefix}${str}` : str;
}
