import { ShopLegalPageSlug } from '../types';

export type SubAppRoute =
  | 'games'
  | 'poste'
  | 'avent'
  | 'mailclub'
  | 'home'
  | 'contact'
  | 'shop'
  | 'legal'
  | 'retraction'
  | 'tracking'
  | 'newsletter'
  | 'account'
  | 'blog'
  | 'faq';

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
export const GAMES_HUB_URL = 'https://stickyandkawaii.eu/#jeux';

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
    cleanHash === 'contactezmoi'
  ) {
    return true;
  }

  if (
    !cleanHash &&
    (lowPath === 'contact' || lowPath === 'contactez-moi' || lowPath === 'contactezmoi')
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
  const lowPath = pathname.replace(/^\/+|\/+$/g, '').toLowerCase().trim();
  const rawHash = hash.replace(/^#\/?/, '').trim();
  const cleanHash = rawHash.toLowerCase().split('?')[0].split('&')[0];

  if (hash.startsWith('#i=') || hash.startsWith('#img=') || hash.startsWith('#i_') || search.includes('i=')) {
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
  onSpaOpen?.();
}

export function getGamesSalonHash(): string {
  if (typeof window === 'undefined') return '#jeux';
  return isGamesSubdomainHost(window.location.hostname) ? '' : '#jeux';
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

  if (window.location.hash !== '#jeux') {
    window.location.hash = '#jeux';
  }
  onSpaOpen?.();
}
