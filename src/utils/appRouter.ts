import { ShopLegalPageSlug } from '../types';

export type SubAppRoute =
  | 'games'
  | 'poste'
  | 'avent'
  | 'mailclub'
  | 'home'
  | 'home_draft'
  | 'contact'
  | 'shop'
  | 'legal'
  | 'retraction'
  | 'tracking'
  | 'newsletter'
  | 'account'
  | 'blog'
  | 'faq'
  | 'valbrume';

export type ShopTabRoute =
  | 'all'
  | 'flash'
  | 'collections_actuelles'
  | 'anciennes_collections'
  | 'hors_collections'
  | 'product'
  | 'cart'
  | 'checkout'
  | 'account'
  | 'newsletter_unsub'
  | 'bv';

export const MAIN_HOME_HOSTS = new Set(['stickyandkawaii.eu', 'www.stickyandkawaii.eu']);
export const GAMES_SUBDOMAIN_HOSTS = new Set(['jeux.stickyandkawaii.eu', 'www.jeux.stickyandkawaii.eu']);

export const MAIN_HOME_URL = 'https://stickyandkawaii.eu/';
export const GAMES_HUB_URL = 'https://stickyandkawaii.eu/jeux';
export const ROUTE_CHANGED_EVENT = 'sk-route-changed';

export interface LocationInput {
  hostname?: string;
  pathname?: string;
  hash?: string;
  search?: string;
}

export interface ResolvedAppRoute {
  subApp: SubAppRoute;
  postCode: string | null;
  adventDay: number | null;
  gameCode: { code: string; payload: string } | null;
  isImageHash: boolean;
  shopTab?: ShopTabRoute;
  productSlug?: string | null;
  legalSlug?: ShopLegalPageSlug | null;
  blogSlug?: string | null;
}

const RESERVED_NON_GAME_HASHES = new Set([
  '',
  '_=_',
  'dashboard',
  'create',
  'stats',
  'uploader',
  'generator',
  'portal',
  'login',
  'poste',
  'avent',
  'mailclub',
  'mail-club',
  'presentation',
  'presentation-formules',
  'presentation-mailclub',
  'formules',
  'formules-mail-club',
  'accueil',
  'accueil-brouillon',
  'accueil-v2',
  'nouvel-accueil',
  'home',
  'boutique-accueil',
  'contact',
  'contactez-moi',
  'contactezmoi',
  'boutique',
  'boutique-tous',
  'panier',
  'commande',
  'bv',
  'shop',
  'cart',
  'checkout',
  'compte-client',
  'client',
  'mon-compte',
  'newsletter-unsub',
  'vente-flash',
  'ventes-flash',
  'jeux',
  'games',
  'mentions-legales',
  'cgv',
  'conditions-generales',
  'politique-confidentialite',
  'politique-cookies',
  'livraison-retours',
  'paiement-securite',
  'retractation',
  'droit-de-retractation',
  'suivi-commande',
  'newsletter',
  'mon-compte',
  'espace-client',
  'blog',
  'le-blog',
  'articles',
  'faq',
  'foire-aux-questions',
  'valbrume',
  'plan-valbrume',
  'plan-de-valbrume',
  'village-valbrume',
  'questions-frequentes',
]);

const GAMES_TAB_HASHES = new Set([
  'dashboard',
  'create',
  'stats',
  'uploader',
  'generator',
  'portal',
  'login',
  'jeux',
  'games',
]);

function readLocation(loc?: LocationInput): Required<LocationInput> {
  if (loc) {
    return {
      hostname: (loc.hostname || '').toLowerCase().trim(),
      pathname: loc.pathname || '',
      hash: loc.hash || '',
      search: loc.search || '',
    };
  }
  if (typeof window === 'undefined') {
    return { hostname: '', pathname: '', hash: '', search: '' };
  }
  return {
    hostname: (window.location.hostname || '').toLowerCase().trim(),
    pathname: window.location.pathname || '',
    hash: window.location.hash || '',
    search: window.location.search || '',
  };
}

export function isMainHomeHost(hostname?: string): boolean {
  const host = (hostname ?? (typeof window !== 'undefined' ? window.location.hostname : ''))
    .toLowerCase()
    .trim();
  return MAIN_HOME_HOSTS.has(host);
}

export function isGamesSubdomainHost(hostname?: string): boolean {
  const host = (hostname ?? (typeof window !== 'undefined' ? window.location.hostname : ''))
    .toLowerCase()
    .trim();
  return GAMES_SUBDOMAIN_HOSTS.has(host);
}

export function parsePostRoute(loc?: LocationInput): { isPostOffice: boolean; code: string | null } {
  const { pathname, hash, search } = readLocation(loc);
  const cleanPath = pathname.replace(/^\/+|\/+$/g, '').trim();
  const rawHash = hash.replace(/^#\/?/, '').trim();

  if (rawHash) {
    const low = rawHash.toLowerCase();
    if (low === 'poste') {
      return { isPostOffice: true, code: null };
    }
    if (low.startsWith('poste/')) {
      const code = decodeURIComponent(rawHash.slice(6)).trim();
      return { isPostOffice: true, code: code || null };
    }
    if (rawHash.includes('=')) {
      const p = new URLSearchParams(rawHash);
      const hasGameParam = p.has('g') || p.has('play') || p.has('game') || p.has('id') || p.has('i') || p.has('img');
      if (!hasGameParam) {
        const postCode = p.get('p') || p.get('poste');
        if (postCode !== null) {
          return { isPostOffice: true, code: postCode.trim() || null };
        }
      }
    }
  }

  if (cleanPath) {
    const lowPath = cleanPath.toLowerCase();
    if (lowPath === 'poste') {
      return { isPostOffice: true, code: null };
    }
    if (lowPath.startsWith('poste/')) {
      const code = decodeURIComponent(cleanPath.slice(6)).trim();
      return { isPostOffice: true, code: code || null };
    }
  }

  if (search) {
    const s = new URLSearchParams(search);
    const hasGameParam = s.has('g') || s.has('play') || s.has('game') || s.has('id') || s.has('i') || s.has('img');
    if (!hasGameParam) {
      const postCode = s.get('poste') || s.get('p');
      if (postCode !== null) {
        return { isPostOffice: true, code: postCode.trim() || null };
      }
    }
  }

  return { isPostOffice: false, code: null };
}

export function parseAdventRoute(loc?: LocationInput): { isAdvent: boolean; day: number | null } {
  const { pathname, hash, search } = readLocation(loc);
  const cleanPath = pathname.replace(/^\/+|\/+$/g, '').trim();
  const rawHash = hash.replace(/^#\/?/, '').trim();

  const parseDayNum = (val: string | null): number | null => {
    if (!val) return null;
    const n = Number(val.trim());
    return Number.isInteger(n) && n >= 1 && n <= 24 ? n : null;
  };

  if (rawHash) {
    const low = rawHash.toLowerCase();
    if (low === 'avent') {
      return { isAdvent: true, day: null };
    }
    if (low.startsWith('avent/')) {
      return { isAdvent: true, day: parseDayNum(rawHash.slice(6)) };
    }
    if (rawHash.includes('=')) {
      const p = new URLSearchParams(rawHash);
      const hasGameParam = p.has('g') || p.has('play') || p.has('game') || p.has('id') || p.has('i') || p.has('img');
      if (!hasGameParam) {
        const aventParam = p.get('avent');
        if (aventParam !== null) {
          return { isAdvent: true, day: parseDayNum(aventParam) };
        }
      }
    }
  }

  if (cleanPath) {
    const lowPath = cleanPath.toLowerCase();
    if (lowPath === 'avent') {
      return { isAdvent: true, day: null };
    }
    if (lowPath.startsWith('avent/')) {
      return { isAdvent: true, day: parseDayNum(cleanPath.slice(6)) };
    }
  }

  if (search) {
    const s = new URLSearchParams(search);
    const hasGameParam = s.has('g') || s.has('play') || s.has('game') || s.has('id') || s.has('i') || s.has('img');
    if (!hasGameParam && s.has('avent')) {
      return { isAdvent: true, day: parseDayNum(s.get('avent')) };
    }
  }

  return { isAdvent: false, day: null };
}

export function parseMailClubRoute(loc?: LocationInput): boolean {
  const { pathname, hash, search } = readLocation(loc);
  const lowPath = pathname.replace(/^\/+|\/+$/g, '').toLowerCase().trim();
  const rawHash = hash.replace(/^#\/?/, '').toLowerCase().trim();
  const cleanHash = rawHash.split('?')[0].split('&')[0];

  if (
    cleanHash === 'mailclub' ||
    cleanHash === 'mail-club' ||
    cleanHash === 'presentation' ||
    cleanHash === 'presentation-formules' ||
    cleanHash === 'presentation-mailclub' ||
    cleanHash.startsWith('mailclub') ||
    cleanHash.startsWith('mail-club')
  ) {
    return true;
  }
  if (!cleanHash && (lowPath === 'mailclub' || lowPath === 'mail-club')) {
    return true;
  }
  if (
    !cleanHash &&
    (search.includes('mailclub') ||
      search.includes('mail-club') ||
      search.includes('presentation-mailclub'))
  ) {
    return true;
  }
  return false;
}

export function parseHomeDraftRoute(loc?: LocationInput): boolean {
  const { pathname, hash, search } = readLocation(loc);
  const lowPath = pathname.replace(/^\/+|\/+$/g, '').toLowerCase().trim();
  const rawHash = hash.replace(/^#\/?/, '').toLowerCase().trim();
  const cleanHash = rawHash.split('?')[0].split('&')[0];

  if (
    cleanHash === 'accueil-brouillon' ||
    cleanHash === 'accueil-v2' ||
    cleanHash === 'nouvel-accueil' ||
    cleanHash === 'home-draft'
  ) {
    return true;
  }

  if (
    !cleanHash &&
    (lowPath === 'accueil-brouillon' ||
      lowPath === 'accueil-v2' ||
      lowPath === 'nouvel-accueil' ||
      lowPath === 'home-draft')
  ) {
    return true;
  }

  if (!cleanHash && search) {
    const s = new URLSearchParams(search);
    if (s.has('accueil-brouillon') || s.has('accueil-v2')) {
      return true;
    }
  }

  return false;
}

export function parseExplicitHomeRoute(loc?: LocationInput): boolean {
  const { pathname, hash, search } = readLocation(loc);
  const lowPath = pathname.replace(/^\/+|\/+$/g, '').toLowerCase().trim();
  const rawHash = hash.replace(/^#\/?/, '').toLowerCase().trim();
  const cleanHash = rawHash.split('?')[0].split('&')[0];

  if (
    cleanHash === 'accueil' ||
    cleanHash === 'home' ||
    cleanHash === 'boutique-accueil' ||
    cleanHash.startsWith('accueil/') ||
    cleanHash.startsWith('home/')
  ) {
    return true;
  }

  // Only match path-based /accueil or /home when no other hash route (e.g. #boutique/collections-actuelles, #blog, #contact) is active
  if (
    !cleanHash &&
    (lowPath === 'accueil' ||
      lowPath === 'home' ||
      lowPath === 'boutique-accueil' ||
      lowPath.startsWith('accueil/') ||
      lowPath.startsWith('home/'))
  ) {
    return true;
  }

  if (!cleanHash && search) {
    const s = new URLSearchParams(search);
    if (s.has('accueil') || s.has('home')) {
      return true;
    }
  }

  return false;
}

export function parseContactRoute(loc?: LocationInput): boolean {
  const { pathname, hash, search } = readLocation(loc);
  const lowPath = pathname.replace(/^\/+|\/+$/g, '').toLowerCase().trim();
  const rawHash = hash.replace(/^#\/?/, '').toLowerCase().trim();
  const cleanHash = rawHash.split('?')[0].split('&')[0];

  if (
    cleanHash === 'contact' ||
    cleanHash === 'contactez-moi' ||
    cleanHash === 'contactezmoi' ||
    cleanHash === 'contact-sav'
  ) {
    return true;
  }

  if (
    !cleanHash &&
    (lowPath === 'contact' ||
      lowPath === 'contactez-moi' ||
      lowPath === 'contactezmoi' ||
      lowPath === 'contact-sav')
  ) {
    return true;
  }

  if (!cleanHash && search) {
    const s = new URLSearchParams(search);
    if (s.has('contact') || s.has('contactez-moi')) {
      return true;
    }
  }

  return false;
}

export function parseBlogRoute(loc?: LocationInput): { isBlog: boolean; slug: string | null } {
  const { pathname, hash, search } = readLocation(loc);
  const cleanPath = pathname.replace(/^\/+|\/+$/g, '').trim();
  const lowPath = cleanPath.toLowerCase();
  const rawHash = hash.replace(/^#\/?/, '').trim();
  const lowHash = rawHash.toLowerCase().split('?')[0].split('&')[0];

  if (lowHash === 'blog' || lowHash === 'le-blog' || lowHash === 'articles') {
    const s = search ? new URLSearchParams(search) : null;
    const artParam = s?.get('article')?.trim() || null;
    return { isBlog: true, slug: artParam };
  }
  if (lowHash.startsWith('blog/')) {
    const slugRaw = rawHash.slice(5).split('?')[0].split('&')[0];
    try {
      return { isBlog: true, slug: decodeURIComponent(slugRaw).trim() || null };
    } catch {
      return { isBlog: true, slug: slugRaw.trim() || null };
    }
  }
  if (lowHash.startsWith('article-')) {
    const slugRaw = rawHash.slice(8).split('?')[0].split('&')[0];
    return { isBlog: true, slug: slugRaw.trim() || null };
  }

  if (lowPath === 'blog' || lowPath === 'le-blog') {
    const s = search ? new URLSearchParams(search) : null;
    return { isBlog: true, slug: s?.get('article')?.trim() || null };
  }
  if (lowPath.startsWith('blog/')) {
    const slugRaw = cleanPath.slice(5);
    try {
      return { isBlog: true, slug: decodeURIComponent(slugRaw).trim() || null };
    } catch {
      return { isBlog: true, slug: slugRaw.trim() || null };
    }
  }

  if (search) {
    const s = new URLSearchParams(search);
    const hasGameParam = s.has('g') || s.has('play') || s.has('game') || s.has('id') || s.has('i') || s.has('img');
    if (!hasGameParam && (s.has('article') || s.has('blog'))) {
      return { isBlog: true, slug: s.get('article')?.trim() || null };
    }
  }

  return { isBlog: false, slug: null };
}

export function parseFaqRoute(loc?: LocationInput): boolean {
  const { pathname, hash, search } = readLocation(loc);
  const lowPath = pathname.replace(/^\/+|\/+$/g, '').toLowerCase().trim();
  const rawHash = hash.replace(/^#\/?/, '').toLowerCase().trim();
  const cleanHash = rawHash.split('?')[0].split('&')[0];

  if (
    cleanHash === 'faq' ||
    cleanHash === 'foire-aux-questions' ||
    cleanHash === 'questions-frequentes'
  ) {
    return true;
  }

  if (
    !cleanHash &&
    (lowPath === 'faq' || lowPath === 'foire-aux-questions' || lowPath === 'questions-frequentes')
  ) {
    return true;
  }

  if (!cleanHash && search) {
    const s = new URLSearchParams(search);
    if (s.has('faq')) {
      return true;
    }
  }

  return false;
}

export function parseValbrumeRoute(loc?: LocationInput): boolean {
  const { pathname, hash, search } = readLocation(loc);
  const lowPath = pathname.replace(/^\/+|\/+$/g, '').toLowerCase().trim();
  const rawHash = hash.replace(/^#\/?/, '').toLowerCase().trim();
  const cleanHash = rawHash.split('?')[0].split('&')[0];

  const isValbrumeKey = (v: string) =>
    v === 'valbrume' ||
    v === 'plan-valbrume' ||
    v === 'plan-de-valbrume' ||
    v === 'village-valbrume';

  if (isValbrumeKey(cleanHash)) {
    return true;
  }

  if (!cleanHash && isValbrumeKey(lowPath)) {
    return true;
  }

  if (!cleanHash && search) {
    const s = new URLSearchParams(search);
    if (s.has('valbrume')) {
      return true;
    }
  }

  return false;
}

export function parseLegalOrServiceRoute(loc?: LocationInput): {
  matched: boolean;
  subApp?: 'legal' | 'retraction' | 'tracking' | 'newsletter' | 'account';
  legalSlug?: ShopLegalPageSlug | null;
} {
  const { pathname, hash } = readLocation(loc);
  const lowPath = pathname.replace(/^\/+|\/+$/g, '').toLowerCase().trim();
  const rawHash = hash.replace(/^#\/?/, '').toLowerCase().trim();
  const cleanHash = rawHash.split('?')[0].split('&')[0];

  const matchOne = (seg: string): { subApp: 'legal' | 'retraction' | 'tracking' | 'newsletter' | 'account'; legalSlug?: ShopLegalPageSlug } | null => {
    if (!seg) return null;
    if (seg === 'mentions-legales') return { subApp: 'legal', legalSlug: 'mentions-legales' };
    if (seg === 'cgv' || seg === 'conditions-generales') return { subApp: 'legal', legalSlug: 'cgv' };
    if (seg === 'politique-confidentialite') return { subApp: 'legal', legalSlug: 'politique-confidentialite' };
    if (seg === 'politique-cookies') return { subApp: 'legal', legalSlug: 'politique-cookies' };
    if (seg === 'livraison-retours') return { subApp: 'legal', legalSlug: 'livraison-retours' };
    if (seg === 'paiement-securite' || seg === 'paiement-et-securite') return { subApp: 'legal', legalSlug: 'paiement-securite' };
    if (seg === 'retractation' || seg === 'droit-de-retractation') return { subApp: 'retraction' };
    if (seg === 'suivi-commande') return { subApp: 'tracking' };
    if (seg === 'newsletter') return { subApp: 'newsletter' };
    if (seg === 'mon-compte' || seg === 'espace-client') return { subApp: 'account' };
    return null;
  };

  const byHash = matchOne(cleanHash);
  if (byHash) return { matched: true, subApp: byHash.subApp, legalSlug: byHash.legalSlug || null };
  const byPath = matchOne(lowPath);
  if (byPath) return { matched: true, subApp: byPath.subApp, legalSlug: byPath.legalSlug || null };
  return { matched: false };
}

export function parseShopRoute(loc?: LocationInput): {
  isShop: boolean;
  shopTab: ShopTabRoute;
  productSlug: string | null;
} {
  const { pathname, hash } = readLocation(loc);
  const cleanPath = pathname.replace(/^\/+|\/+$/g, '').trim();
  const lowPath = cleanPath.toLowerCase();
  const rawHash = hash.replace(/^#\/?/, '').trim();
  const lowHash = rawHash.toLowerCase().split('?')[0].split('&')[0];

  const matchSegment = (raw: string, low: string): { isShop: boolean; shopTab: ShopTabRoute; productSlug: string | null } | null => {
    if (!low) return null;
    if (low === 'bv' || low === 'bv-admin') {
      return { isShop: true, shopTab: 'bv', productSlug: null };
    }
    if (low === 'compte-client' || low === 'client' || low === 'mon-compte') {
      return { isShop: true, shopTab: 'account', productSlug: null };
    }
    if (low === 'newsletter-unsub') {
      return { isShop: true, shopTab: 'newsletter_unsub', productSlug: null };
    }
    if (low === 'vente-flash' || low === 'ventes-flash' || low === 'boutique/ventes-flash') {
      return { isShop: true, shopTab: 'flash', productSlug: null };
    }
    if (low === 'panier' || low === 'cart') {
      return { isShop: true, shopTab: 'cart', productSlug: null };
    }
    if (low === 'commande' || low === 'checkout' || low === 'validation-commande') {
      return { isShop: true, shopTab: 'checkout', productSlug: null };
    }
    if (low.startsWith('produit/') && raw.length > 8) {
      return {
        isShop: true,
        shopTab: 'product',
        productSlug: decodeURIComponent(raw.slice(8)).trim(),
      };
    }
    if (low.startsWith('boutique/produit/') && raw.length > 17) {
      return {
        isShop: true,
        shopTab: 'product',
        productSlug: decodeURIComponent(raw.slice(17)).trim(),
      };
    }
    const decodedLow = (() => {
      try {
        return decodeURIComponent(low);
      } catch {
        return low;
      }
    })();
    if (decodedLow === 'boutique' || decodedLow === 'shop' || decodedLow === 'boutique-tous' || decodedLow === 'produits') {
      return { isShop: true, shopTab: 'all', productSlug: null };
    }
    if (
      decodedLow === 'boutique/collections-actuelles' ||
      decodedLow === 'collections-actuelles' ||
      decodedLow === 'nouveautes' ||
      decodedLow === 'catégorie/nouveautes' ||
      decodedLow === 'categorie/nouveautes'
    ) {
      return { isShop: true, shopTab: 'collections_actuelles', productSlug: null };
    }
    if (
      decodedLow === 'boutique/anciennes-collections' ||
      decodedLow === 'anciennes-collections' ||
      decodedLow === 'ancienne-collection' ||
      decodedLow === 'catégorie/ancienne-collection' ||
      decodedLow === 'categorie/ancienne-collection' ||
      decodedLow === 'catégorie/anciennes-collections' ||
      decodedLow === 'categorie/anciennes-collections'
    ) {
      return { isShop: true, shopTab: 'anciennes_collections', productSlug: null };
    }
    if (
      decodedLow === 'boutique/hors-collections' ||
      decodedLow === 'hors-collections' ||
      decodedLow === 'catégorie/hors-collections' ||
      decodedLow === 'categorie/hors-collections'
    ) {
      return { isShop: true, shopTab: 'hors_collections', productSlug: null };
    }
    return null;
  };

  const byHash = matchSegment(rawHash, lowHash);
  if (byHash) return byHash;

  const byPath = matchSegment(cleanPath, lowPath);
  if (byPath) return byPath;

  return { isShop: false, shopTab: 'all', productSlug: null };
}

export function parseGameOrImageRoute(loc?: LocationInput): {
  isExplicitGamesRoute: boolean;
  isImageHash: boolean;
  gameCode: { code: string; payload: string } | null;
} {
  const { pathname, hash, search } = readLocation(loc);
  const cleanPath = pathname.replace(/^\/+|\/+$/g, '').trim();
  const lowPath = cleanPath.toLowerCase();
  const rawHash = hash.replace(/^#\/?/, '').trim();
  const cleanHash = rawHash.toLowerCase().split('?')[0].split('&')[0];

  if (
    hash.startsWith('#i=') ||
    hash.startsWith('#img=') ||
    hash.startsWith('#i_') ||
    lowPath.startsWith('img/') ||
    search.includes('i=')
  ) {
    return { isExplicitGamesRoute: true, isImageHash: true, gameCode: null };
  }

  let code = '';
  let payload = '';

  if (rawHash) {
    if (rawHash.includes('&') || rawHash.includes('=')) {
      const p = new URLSearchParams(rawHash);
      code = p.get('g') || p.get('play') || p.get('game') || p.get('id') || '';
      payload = p.get('p') || '';
    }
    if (!code) {
      if (rawHash.startsWith('g=')) code = rawHash.replace('g=', '');
      else if (rawHash.startsWith('play=')) code = rawHash.replace('play=', '');
      else if (rawHash.startsWith('g_')) code = rawHash.replace('g_', '');
      else if (rawHash.startsWith('game=')) code = rawHash.replace('game=', '');
      else if (rawHash.startsWith('game-')) code = rawHash;
      else if (!RESERVED_NON_GAME_HASHES.has(rawHash.toLowerCase())) {
        code = rawHash;
      }
    }
  }

  if (!code && cleanPath) {
    if (lowPath.startsWith('jeu/') && cleanPath.length > 4) {
      code = decodeURIComponent(cleanPath.slice(4)).trim();
    } else if (lowPath.startsWith('g/') && cleanPath.length > 2) {
      code = decodeURIComponent(cleanPath.slice(2)).trim();
    } else if (lowPath.startsWith('play/') && cleanPath.length > 5) {
      code = decodeURIComponent(cleanPath.slice(5)).trim();
    }
  }

  if (!code && search) {
    const s = new URLSearchParams(search);
    code = s.get('g') || s.get('play') || s.get('game') || s.get('id') || '';
    payload = payload || s.get('p') || '';
  }

  const gameCode = code && code.trim() ? { code: code.trim(), payload: payload.trim() } : null;
  const isExplicitGamesRoute =
    Boolean(gameCode) ||
    lowPath === 'jeux' ||
    lowPath === 'games' ||
    GAMES_TAB_HASHES.has(lowPath) ||
    GAMES_TAB_HASHES.has(cleanHash);

  return { isExplicitGamesRoute, isImageHash: false, gameCode };
}

export function resolveAppRoute(loc?: LocationInput): ResolvedAppRoute {
  const current = readLocation(loc);

  const postRoute = parsePostRoute(current);
  if (postRoute.isPostOffice) {
    return {
      subApp: 'poste',
      postCode: postRoute.code,
      adventDay: null,
      gameCode: null,
      isImageHash: false,
    };
  }

  const adventRoute = parseAdventRoute(current);
  if (adventRoute.isAdvent) {
    return {
      subApp: 'avent',
      postCode: null,
      adventDay: adventRoute.day,
      gameCode: null,
      isImageHash: false,
    };
  }

  if (parseMailClubRoute(current)) {
    return {
      subApp: 'mailclub',
      postCode: null,
      adventDay: null,
      gameCode: null,
      isImageHash: false,
    };
  }

  if (parseHomeDraftRoute(current)) {
    return {
      subApp: 'home_draft',
      postCode: null,
      adventDay: null,
      gameCode: null,
      isImageHash: false,
    };
  }

  if (parseExplicitHomeRoute(current)) {
    return {
      subApp: 'home',
      postCode: null,
      adventDay: null,
      gameCode: null,
      isImageHash: false,
    };
  }

  if (parseContactRoute(current)) {
    return {
      subApp: 'contact',
      postCode: null,
      adventDay: null,
      gameCode: null,
      isImageHash: false,
    };
  }

  const blogRoute = parseBlogRoute(current);
  if (blogRoute.isBlog) {
    return {
      subApp: 'blog',
      postCode: null,
      adventDay: null,
      gameCode: null,
      isImageHash: false,
      blogSlug: blogRoute.slug,
    };
  }

  if (parseFaqRoute(current)) {
    return {
      subApp: 'faq',
      postCode: null,
      adventDay: null,
      gameCode: null,
      isImageHash: false,
    };
  }

  if (parseValbrumeRoute(current)) {
    return {
      subApp: 'valbrume',
      postCode: null,
      adventDay: null,
      gameCode: null,
      isImageHash: false,
    };
  }

  const legalOrService = parseLegalOrServiceRoute(current);
  if (legalOrService.matched && legalOrService.subApp) {
    return {
      subApp: legalOrService.subApp,
      postCode: null,
      adventDay: null,
      gameCode: null,
      isImageHash: false,
      legalSlug: legalOrService.legalSlug || null,
    };
  }

  const shopRoute = parseShopRoute(current);
  if (shopRoute.isShop) {
    return {
      subApp: 'shop',
      postCode: null,
      adventDay: null,
      gameCode: null,
      isImageHash: false,
      shopTab: shopRoute.shopTab,
      productSlug: shopRoute.productSlug,
    };
  }

  const gameOrImg = parseGameOrImageRoute(current);
  if (gameOrImg.isExplicitGamesRoute) {
    return {
      subApp: 'games',
      postCode: null,
      adventDay: null,
      gameCode: gameOrImg.gameCode,
      isImageHash: gameOrImg.isImageHash,
    };
  }

  if (isMainHomeHost(current.hostname)) {
    return {
      subApp: 'home',
      postCode: null,
      adventDay: null,
      gameCode: null,
      isImageHash: false,
    };
  }

  return {
    subApp: 'games',
    postCode: null,
    adventDay: null,
    gameCode: null,
    isImageHash: false,
  };
}

/**
 * Converts a legacy hash or path string (e.g. "#boutique", "#produit/abc", "#g=123", "/contact")
 * into a clean SEO pathname without any "#".
 */
export function normalizeToCleanPath(rawTarget: string): string {
  const trimmed = (rawTarget || '').trim();
  if (!trimmed || trimmed === '#' || trimmed === '#/' || trimmed === '/') {
    return '/';
  }

  // Strip leading # or #/
  let body = trimmed.replace(/^#\/?/, '').replace(/^\/+/, '');
  if (!body) return '/';

  // Convert legacy key=value hashes into clean paths
  if (body.startsWith('g=')) {
    const val = body.slice(2).split('&')[0];
    return val ? `/jeu/${encodeURIComponent(decodeURIComponent(val))}` : '/jeux';
  }
  if (body.startsWith('play=')) {
    const val = body.slice(5).split('&')[0];
    return val ? `/jeu/${encodeURIComponent(decodeURIComponent(val))}` : '/jeux';
  }
  if (body.startsWith('game=')) {
    const val = body.slice(5).split('&')[0];
    return val ? `/jeu/${encodeURIComponent(decodeURIComponent(val))}` : '/jeux';
  }
  if (body.startsWith('p=')) {
    const val = body.slice(2).split('&')[0];
    return val ? `/poste/${encodeURIComponent(decodeURIComponent(val))}` : '/poste';
  }
  if (body.startsWith('i=') || body.startsWith('img=')) {
    const val = body.replace(/^(?:img|i)=/, '').split('&')[0];
    return val ? `/img/${encodeURIComponent(decodeURIComponent(val))}` : '/jeux';
  }
  if (body === 'contact-sav') return '/contact';

  return `/${body}`;
}

/**
 * Navigates to a clean URL path via HTML5 History API (zero "#" in the address bar)
 * and notifies listeners so App.tsx stays immediately in sync.
 */
export function navigateToPath(
  pathOrHash: string,
  options?: { replace?: boolean; silent?: boolean }
): void {
  if (typeof window === 'undefined') return;
  const cleanPath = normalizeToCleanPath(pathOrHash);
  const currentFull = `${window.location.pathname}${window.location.search}${window.location.hash}`;

  if (currentFull !== cleanPath) {
    try {
      if (options?.replace) {
        window.history.replaceState(null, '', cleanPath);
      } else {
        window.history.pushState(null, '', cleanPath);
      }
    } catch {
      // Fallback if history API is restricted
    }
  }

  if (!options?.silent) {
    window.dispatchEvent(new CustomEvent(ROUTE_CHANGED_EVENT, { detail: { path: cleanPath } }));
  }
}

/**
 * If the current URL contains a legacy "#route" hash (e.g. from an old bookmark or email),
 * returns its clean SEO pathname so we can upgrade the address bar via replaceState.
 */
export function convertLegacyHashToCleanPath(loc?: LocationInput): string | null {
  const { hash } = readLocation(loc);
  if (!hash || hash === '#') return null;
  const raw = hash.replace(/^#\/?/, '').trim();
  if (!raw || raw === '_=_') return '/';
  // Preserve genuine in-page scroll anchors
  if (raw === 'formules' || raw === 'formules-mail-club') return null;

  if (raw.startsWith('i=') || raw.startsWith('img=') || raw.startsWith('i_')) {
    const shortId = raw.replace(/^(?:img=|i=|i_)/, '').split('&')[0].trim();
    return shortId ? `/img/${encodeURIComponent(shortId)}` : '/jeux';
  }

  const resolved = resolveAppRoute(loc);
  return getCanonicalPathForRoute(resolved);
}

/**
 * Returns the canonical clean pathname (without "#") for any resolved route.
 */
export function getCanonicalPathForRoute(resolved: ResolvedAppRoute): string {
  switch (resolved.subApp) {
    case 'home':
      return isMainHomeHost() ? '/' : '/accueil';
    case 'home_draft':
      return '/accueil-brouillon';
    case 'shop':
      if (resolved.shopTab === 'bv') return '/bv';
      if (resolved.shopTab === 'cart') return '/panier';
      if (resolved.shopTab === 'checkout') return '/commande';
      if (resolved.shopTab === 'account') return '/mon-compte';
      if (resolved.shopTab === 'newsletter_unsub') return '/newsletter-unsub';
      if (resolved.shopTab === 'flash') return '/boutique/ventes-flash';
      if (resolved.shopTab === 'product' && resolved.productSlug) {
        return `/produit/${encodeURIComponent(resolved.productSlug)}`;
      }
      if (resolved.shopTab === 'collections_actuelles') return '/boutique/collections-actuelles';
      if (resolved.shopTab === 'anciennes_collections') return '/boutique/anciennes-collections';
      if (resolved.shopTab === 'hors_collections') return '/boutique/hors-collections';
      return '/boutique';
    case 'blog':
      return resolved.blogSlug ? `/blog/${encodeURIComponent(resolved.blogSlug)}` : '/blog';
    case 'mailclub':
      return '/mailclub';
    case 'poste':
      return resolved.postCode ? `/poste/${encodeURIComponent(resolved.postCode)}` : '/poste';
    case 'avent':
      return resolved.adventDay ? `/avent/${resolved.adventDay}` : '/avent';
    case 'contact':
      return '/contact';
    case 'faq':
      return '/faq';
    case 'valbrume':
      return '/valbrume';
    case 'legal':
      return `/${resolved.legalSlug || 'mentions-legales'}`;
    case 'retraction':
      return '/retractation';
    case 'tracking':
      return '/suivi-commande';
    case 'newsletter':
      return '/newsletter';
    case 'account':
      return '/mon-compte';
    case 'games':
      if (resolved.gameCode?.code) {
        return `/jeu/${encodeURIComponent(resolved.gameCode.code)}`;
      }
      return isGamesSubdomainHost() ? '/' : '/jeux';
    default:
      return '/';
  }
}

export function navigateToMainHome(onSpaOpen?: () => void): void {
  if (typeof window === 'undefined') {
    onSpaOpen?.();
    return;
  }

  const host = (window.location.hostname || '').toLowerCase().trim();

  if (host === 'stickyandkawaii.eu') {
    if (window.location.pathname !== '/' || window.location.hash || window.location.search) {
      window.history.pushState(null, '', '/');
    }
    if (!onSpaOpen) {
      window.dispatchEvent(new CustomEvent(ROUTE_CHANGED_EVENT, { detail: { path: '/' } }));
    }
    onSpaOpen?.();
    return;
  }

  if (isGamesSubdomainHost(host) || host === 'www.stickyandkawaii.eu') {
    window.location.assign(MAIN_HOME_URL);
    return;
  }

  if (window.location.pathname !== '/accueil' || window.location.hash) {
    window.history.pushState(null, '', '/accueil');
  }
  if (!onSpaOpen) {
    window.dispatchEvent(new CustomEvent(ROUTE_CHANGED_EVENT, { detail: { path: '/accueil' } }));
  }
  onSpaOpen?.();
}

export function getGamesSalonPath(): string {
  if (typeof window === 'undefined') return '/jeux';
  return isGamesSubdomainHost(window.location.hostname) ? '/' : '/jeux';
}

export function getGamesSalonHash(): string {
  return getGamesSalonPath();
}

export function navigateToGamesSalon(onSpaOpen?: () => void): void {
  if (typeof window === 'undefined') {
    onSpaOpen?.();
    return;
  }

  const host = (window.location.hostname || '').toLowerCase().trim();

  if (isGamesSubdomainHost(host) || host === 'www.stickyandkawaii.eu') {
    window.location.assign(GAMES_HUB_URL);
    return;
  }

  navigateToPath('/jeux', { silent: Boolean(onSpaOpen) });
  onSpaOpen?.();
}
