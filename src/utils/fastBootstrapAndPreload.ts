import mainFirebaseConfig from '../../firebase-applet-config.json';
import blogFirebaseConfig from '../blog/firebase-blog-config.json';
import { deserializeFromFirestore } from '../firebase';
import {
  HomePageSettings,
  ShopProduct,
  ShopStoreSettings,
} from '../types';
import { isProductNewActive } from './shopPricingEngine';
import { getEffectiveProductStock } from '../data/defaultShopSettings';
import { isObsoleteDemoArticle, isObsoleteDemoComment } from '../blog/data/initialArticles';

interface FirebaseRestConfig {
  projectId: string;
  firestoreDatabaseId?: string;
  apiKey?: string;
}

export const decodeFirestoreRestValue = (val: Record<string, any>): unknown => {
  if (!val || typeof val !== 'object') return null;
  if ('stringValue' in val) return String(val.stringValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('arrayValue' in val) {
    const items = Array.isArray(val.arrayValue?.values) ? val.arrayValue.values : [];
    return items.map((item: Record<string, any>) => decodeFirestoreRestValue(item));
  }
  if ('mapValue' in val) {
    const fields = val.mapValue?.fields || {};
    const obj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      obj[k] = decodeFirestoreRestValue(v as Record<string, any>);
    }
    return obj;
  }
  return null;
};

const decodeRestFields = <T>(fields: Record<string, any> | undefined): T | null => {
  if (!fields || typeof fields !== 'object') return null;
  const decoded: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    decoded[k] = decodeFirestoreRestValue(v as Record<string, any>);
  }
  return deserializeFromFirestore(decoded) as unknown as T;
};

const getRestBaseUrl = (cfg: FirebaseRestConfig): string => {
  const dbId = cfg.firestoreDatabaseId || '(default)';
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(dbId)}/documents`;
};

interface EarlyBootWindow extends Window {
  __SK_EARLY_BOOT__?: {
    homePromise?: Promise<any>;
    shopSettingsPromise?: Promise<any>;
    shopSettingsApiPromise?: Promise<any>;
    productsPromise?: Promise<any>;
  };
  __SK_BOOT_HYDRATED__?: {
    homeSettings: HomePageSettings | null;
    shopSettings: ShopStoreSettings | null;
    shopProducts: ShopProduct[] | null;
  };
}

let earlyBootConsumedPromise: Promise<{
  homeSettings: HomePageSettings | null;
  shopSettings: ShopStoreSettings | null;
  shopProducts: ShopProduct[] | null;
}> | null = null;

export function getHydratedBootSnapshot(): {
  homeSettings: HomePageSettings | null;
  shopSettings: ShopStoreSettings | null;
  shopProducts: ShopProduct[] | null;
} | null {
  if (typeof window === 'undefined') return null;
  return (window as EarlyBootWindow).__SK_BOOT_HYDRATED__ || null;
}

/**
 * Decodes the parallel Firestore REST + API fetches started in <head> (0 ms) and stores
 * them synchronously on window.__SK_BOOT_HYDRATED__ so React mounts with live data & theme on frame 1.
 */
export function consumeEarlyBootData(): Promise<{
  homeSettings: HomePageSettings | null;
  shopSettings: ShopStoreSettings | null;
  shopProducts: ShopProduct[] | null;
}> {
  if (earlyBootConsumedPromise) return earlyBootConsumedPromise;

  earlyBootConsumedPromise = (async () => {
    const win = typeof window !== 'undefined' ? (window as EarlyBootWindow) : null;
    const early = win?.__SK_EARLY_BOOT__;
    if (!early) {
      return { homeSettings: null, shopSettings: null, shopProducts: null };
    }

    const [rawHome, rawShopSet, rawShopApi, rawProds] = await Promise.all([
      early.homePromise?.catch(() => null) ?? Promise.resolve(null),
      early.shopSettingsPromise?.catch(() => null) ?? Promise.resolve(null),
      early.shopSettingsApiPromise?.catch(() => null) ?? Promise.resolve(null),
      early.productsPromise?.catch(() => null) ?? Promise.resolve(null),
    ]);

    const homeSettings = rawHome?.fields ? decodeRestFields<HomePageSettings>(rawHome.fields) : null;
    const fsShopSettings = rawShopSet?.fields ? decodeRestFields<ShopStoreSettings>(rawShopSet.fields) : null;
    const apiShopSettings: ShopStoreSettings | null =
      rawShopApi && typeof rawShopApi === 'object' && rawShopApi.settings
        ? (rawShopApi.settings as ShopStoreSettings)
        : null;

    let shopSettings: ShopStoreSettings | null = null;
    if (fsShopSettings && apiShopSettings) {
      shopSettings =
        (fsShopSettings.updatedAt || 0) >= (apiShopSettings.updatedAt || 0)
          ? fsShopSettings
          : apiShopSettings;
    } else {
      shopSettings = fsShopSettings || apiShopSettings;
    }

    if (shopSettings && typeof document !== 'undefined') {
      try {
        const theme =
          shopSettings.siteTheme === 'hiver' ||
          shopSettings.siteTheme === 'classique' ||
          shopSettings.siteTheme === 'noel'
            ? shopSettings.siteTheme
            : 'noel';
        document.documentElement.dataset.skTheme = theme;
        window.localStorage.setItem('sk_site_theme', theme);
      } catch {
        // ignore storage errors
      }
    }

    let shopProducts: ShopProduct[] | null = null;
    if (Array.isArray(rawProds)) {
      const parsed: ShopProduct[] = [];
      for (const row of rawProds) {
        if (row?.document?.fields) {
          const item = decodeRestFields<ShopProduct>(row.document.fields);
          if (item && item.id) parsed.push(item);
        }
      }
      if (parsed.length > 0) {
        shopProducts = dedupeAndSortShopProducts(parsed);
      }
    }

    const hydrated = { homeSettings, shopSettings, shopProducts };
    if (win) {
      win.__SK_BOOT_HYDRATED__ = hydrated;
    }
    return hydrated;
  })();

  return earlyBootConsumedPromise;
}

export async function fetchFirestoreDocViaRest<T>(
  collectionId: string,
  docId: string,
  options?: { config?: FirebaseRestConfig; timeoutMs?: number }
): Promise<T | null> {
  // Reuse parallel <head> fetch when requesting shop_settings/default or home_settings/default
  if (!options?.config && typeof window !== 'undefined') {
    const early = (window as EarlyBootWindow).__SK_EARLY_BOOT__;
    if (early && collectionId === 'shop_settings' && docId === 'default' && early.shopSettingsPromise) {
      const json = await early.shopSettingsPromise.catch(() => null);
      if (json?.fields) return decodeRestFields<T>(json.fields);
    }
    if (early && collectionId === 'home_settings' && docId === 'default' && early.homePromise) {
      const json = await early.homePromise.catch(() => null);
      if (json?.fields) return decodeRestFields<T>(json.fields);
    }
  }

  const cfg = (options?.config || mainFirebaseConfig) as FirebaseRestConfig;
  if (!cfg?.projectId) return null;

  const base = getRestBaseUrl(cfg);
  const keyParam = cfg.apiKey ? `?key=${encodeURIComponent(cfg.apiKey)}` : '';
  const url = `${base}/${encodeURIComponent(collectionId)}/${encodeURIComponent(docId)}${keyParam}`;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller
    ? window.setTimeout(() => controller.abort(), options?.timeoutMs ?? 7000)
    : null;

  try {
    const res = await fetch(url, { cache: 'no-store', signal: controller?.signal });
    if (!res.ok) return null;
    const json = await res.json();
    return decodeRestFields<T>(json?.fields);
  } catch {
    return null;
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

export async function fetchActiveShopProductsViaRest(
  timeoutMs: number = 7500
): Promise<ShopProduct[] | null> {
  if (typeof window !== 'undefined') {
    const early = (window as EarlyBootWindow).__SK_EARLY_BOOT__;
    if (early?.productsPromise) {
      const rows = await early.productsPromise.catch(() => null);
      if (Array.isArray(rows)) {
        const products: ShopProduct[] = [];
        for (const row of rows) {
          if (row?.document?.fields) {
            const parsed = decodeRestFields<ShopProduct>(row.document.fields);
            if (parsed && parsed.id) products.push(parsed);
          }
        }
        if (products.length > 0) return products;
      }
    }
  }

  const cfg = mainFirebaseConfig as FirebaseRestConfig;
  if (!cfg?.projectId) return null;

  const base = getRestBaseUrl(cfg);
  const keyParam = cfg.apiKey ? `?key=${encodeURIComponent(cfg.apiKey)}` : '';
  const url = `${base}:runQuery${keyParam}`;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const res = await fetch(url, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      signal: controller?.signal,
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'shop_products' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'status' },
              op: 'EQUAL',
              value: { stringValue: 'active' },
            },
          },
          limit: 200,
        },
      }),
    });
    if (!res.ok) return null;
    const rows = await res.json();
    if (!Array.isArray(rows)) return null;

    const products: ShopProduct[] = [];
    for (const row of rows) {
      if (row?.document?.fields) {
        const parsed = decodeRestFields<ShopProduct>(row.document.fields);
        if (parsed && parsed.id) {
          products.push(parsed);
        }
      }
    }
    return products;
  } catch {
    return null;
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

export interface FastBlogSyncResult {
  articles: Array<{ id?: string; coverImage?: string; imageUrl?: string }>;
}

let blogPrefetchPromise: Promise<FastBlogSyncResult | null> | null = null;

export function fetchBlogSyncViaRestAndCache(
  timeoutMs: number = 3500
): Promise<FastBlogSyncResult | null> {
  if (blogPrefetchPromise) return blogPrefetchPromise;

  blogPrefetchPromise = (async () => {
    try {
      // Skip Firestore read if blog cache was synced less than 5 minutes ago
      try {
        const lastTs = Number(localStorage.getItem('sk_ttl_blog_sync') || '0');
        const cachedRaw = localStorage.getItem('sticky_kawaii_blog_articles_v2');
        if (lastTs > 0 && Date.now() - lastTs < 5 * 60 * 1000 && cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (Array.isArray(parsed)) {
            return { articles: parsed };
          }
        }
      } catch {}

      const cloudData = await fetchFirestoreDocViaRest<any>('blog_sync', 'latest', {
        config: blogFirebaseConfig as FirebaseRestConfig,
        timeoutMs,
      });
      const backupData = cloudData?.data;
      if (!backupData || typeof backupData !== 'object') return null;

      const cloudArticles = Array.isArray(backupData.articles)
        ? backupData.articles.filter((a: any) => a && !isObsoleteDemoArticle(a))
        : [];

      try {
        localStorage.setItem('sticky_kawaii_blog_articles_v2', JSON.stringify(cloudArticles));
        if (Array.isArray(backupData.categories) && backupData.categories.length > 0) {
          localStorage.setItem('sticky_kawaii_blog_categories_v2', JSON.stringify(backupData.categories));
        }
        if (Array.isArray(backupData.comments)) {
          const cleanComments = backupData.comments.filter((c: any) => c && !isObsoleteDemoComment(c));
          localStorage.setItem('sticky_kawaii_blog_comments_v2', JSON.stringify(cleanComments));
        }
        if (Array.isArray(backupData.subscribers)) {
          localStorage.setItem('sticky_kawaii_blog_subscribers_v2', JSON.stringify(backupData.subscribers));
        }
        if (Array.isArray(backupData.polls)) {
          localStorage.setItem('sticky_kawaii_blog_polls_v2', JSON.stringify(backupData.polls));
        }
        if (backupData.userPollVotes) {
          localStorage.setItem('sticky_kawaii_blog_user_poll_votes_v2', JSON.stringify(backupData.userPollVotes));
        }
        if (backupData.userReactions) {
          localStorage.setItem('sticky_kawaii_blog_user_reactions_v2', JSON.stringify(backupData.userReactions));
        }
        if (cloudData.timestamp) {
          localStorage.setItem('sticky_kawaii_blog_last_sync_timestamp_v2', String(cloudData.timestamp));
        }
        localStorage.setItem('sk_ttl_blog_sync', String(Date.now()));
      } catch {
        // Ignore quota errors
      }

      return { articles: cloudArticles };
    } catch {
      return null;
    }
  })();

  return blogPrefetchPromise;
}

/**
 * Converts heavy (~1 MB uncompressed PNG) images.sumup.com product photos into
 * lightweight (~25-35 KB) WebP thumbnails cached on Cloudflare's edge via wsrv.nl.
 * Non-SumUp URLs, data URLs, and relative paths are returned untouched.
 */
export function getOptimizedProductImageUrl(
  url: string | undefined | null,
  width: number = 480
): string {
  const clean = typeof url === 'string' ? url.trim() : '';
  if (!clean) return '';
  if (clean.startsWith('https://images.sumup.com/') || clean.startsWith('http://images.sumup.com/')) {
    const safeWidth = Math.max(120, Math.min(1400, Math.round(width)));
    return `https://wsrv.nl/?url=${encodeURIComponent(clean)}&w=${safeWidth}&output=webp&q=80&we`;
  }
  return clean;
}

/**
 * Automatic fallback handler for <img> tags using getOptimizedProductImageUrl:
 * if the WebP CDN ever fails, transparently falls back once to the original raw URL.
 */
export function handleOptimizedImageError(
  event: { currentTarget: HTMLImageElement },
  rawUrl?: string | null,
  onFinalError?: () => void
): void {
  const img = event.currentTarget;
  const cleanRaw = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (cleanRaw && img.dataset.rawFallback !== '1' && img.src !== cleanRaw) {
    img.dataset.rawFallback = '1';
    img.src = cleanRaw;
    return;
  }
  if (onFinalError) onFinalError();
}

const decodedImagesSet = new Set<string>();

function preloadSingleImage(url: string): Promise<void> {
  if (!url || decodedImagesSet.has(url)) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';
    const done = () => {
      decodedImagesSet.add(url);
      resolve();
    };
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(done).catch(done);
      } else {
        done();
      }
    };
    img.onerror = () => resolve();
    img.src = url;
    if (img.complete && img.naturalWidth > 0) {
      if (typeof img.decode === 'function') {
        img.decode().then(done).catch(done);
      } else {
        done();
      }
    }
  });
}

/**
 * Preloads and decodes a set of critical above-the-fold images so they paint
 * immediately in a single frame with zero progressive pop-in.
 */
export async function preloadImagesAndDecode(
  urls: Array<string | undefined | null>,
  maxWaitMs: number = 1400
): Promise<void> {
  const unique = Array.from(
    new Set(
      urls
        .map((u) => (typeof u === 'string' ? u.trim() : ''))
        .filter((u) => u.length > 0 && !decodedImagesSet.has(u))
    )
  );
  if (unique.length === 0) return;

  await Promise.race([
    Promise.all(unique.map((u) => preloadSingleImage(u))),
    new Promise<void>((resolve) => window.setTimeout(resolve, maxWaitMs)),
  ]);
}

/**
 * Quietly warms the browser's HTTP image cache in small batches during idle time
 * so secondary pages (Boutique, Blog, etc.) display product photos instantaneously.
 */
export function preloadImagesInBackground(
  urls: Array<string | undefined | null>,
  batchSize: number = 6
): void {
  const queue = Array.from(
    new Set(
      urls
        .map((u) => (typeof u === 'string' ? u.trim() : ''))
        .filter((u) => u.length > 0 && !decodedImagesSet.has(u))
    )
  );
  if (queue.length === 0) return;

  let cursor = 0;
  const runNextBatch = () => {
    if (cursor >= queue.length) return;
    const slice = queue.slice(cursor, cursor + batchSize);
    cursor += batchSize;
    Promise.all(slice.map((u) => preloadSingleImage(u))).then(() => {
      if (cursor >= queue.length) return;
      if (typeof (window as any).requestIdleCallback === 'function') {
        (window as any).requestIdleCallback(() => runNextBatch(), { timeout: 1500 });
      } else {
        window.setTimeout(runNextBatch, 250);
      }
    });
  };

  if (typeof (window as any).requestIdleCallback === 'function') {
    (window as any).requestIdleCallback(() => runNextBatch(), { timeout: 1200 });
  } else {
    window.setTimeout(runNextBatch, 400);
  }
}

export function getPrimaryProductImage(product: ShopProduct): string {
  if (!product) return '';
  if (typeof product.imageUrl === 'string' && product.imageUrl.trim()) {
    return product.imageUrl.trim();
  }
  if (Array.isArray(product.galleryUrls) && product.galleryUrls.length > 0 && product.galleryUrls[0]) {
    return product.galleryUrls[0];
  }
  if (Array.isArray(product.variants)) {
    const withImg = product.variants.find((v) => v?.imageUrl);
    if (withImg?.imageUrl) return withImg.imageUrl;
  }
  return '';
}

export function dedupeAndSortShopProducts(products: ShopProduct[]): ShopProduct[] {
  const byNameMap = new Map<string, ShopProduct>();
  for (const prod of products) {
    if (!prod || !prod.id) continue;
    const key = (prod.name || '').trim().toLowerCase() || prod.id;
    const prev = byNameMap.get(key);
    if (!prev) {
      byNameMap.set(key, prod);
    } else {
      const prevScore =
        ((prev.variants?.length || 0) > 0 ? 10000000000000 : 0) +
        (prev.priceCents > 0 ? 1000000000000 : 0) +
        (prev.updatedAt || prev.createdAt || 0);
      const prodScore =
        ((prod.variants?.length || 0) > 0 ? 10000000000000 : 0) +
        (prod.priceCents > 0 ? 1000000000000 : 0) +
        (prod.updatedAt || prod.createdAt || 0);
      if (prodScore >= prevScore) {
        byNameMap.set(key, prod);
      }
    }
  }
  return Array.from(byNameMap.values()).sort(
    (a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)
  );
}

export function extractHomeCriticalImageUrls(
  home: HomePageSettings,
  shopProducts: ShopProduct[]
): string[] {
  const urls: string[] = [];
  const hidden = new Set(home.hiddenSections || []);
  const nowTs = Date.now();
  const isScheduledHidden = (secId: string) => {
    const sched = home.sectionSchedules?.[secId];
    return typeof sched === 'number' && sched > nowTs;
  };
  const isVisible = (secId: string) => !hidden.has(secId) && !isScheduledHidden(secId);

  if (isVisible('hero') && !home.hideHeroImage && home.heroImageUrl) {
    urls.push(home.heroImageUrl);
  }

  const activeOnline = (shopProducts || []).filter(
    (p) => p && p.status === 'active' && !p.isGiftCard
  );
  const sortedNovelties =
    activeOnline.length > 0
      ? [...activeOnline].sort((a, b) => {
          const aNew = isProductNewActive(a, nowTs) ? 1 : 0;
          const bNew = isProductNewActive(b, nowTs) ? 1 : 0;
          if (bNew !== aNew) return bNew - aNew;
          const aCurr = a.category === 'collections_actuelles' ? 1 : 0;
          const bCurr = b.category === 'collections_actuelles' ? 1 : 0;
          if (bCurr !== aCurr) return bCurr - aCurr;
          const aInStock = getEffectiveProductStock(a) > 0 ? 1 : 0;
          const bInStock = getEffectiveProductStock(b) > 0 ? 1 : 0;
          if (bInStock !== aInStock) return bInStock - aInStock;
          return (b.createdAt || b.updatedAt || 0) - (a.createdAt || a.updatedAt || 0);
        })
      : [];

  if (isVisible('novelties')) {
    const maxItems = Math.max(1, Math.min(12, Number(home.noveltiesMaxItems || 4)));
    if (sortedNovelties.length > 0) {
      sortedNovelties.slice(0, maxItems).forEach((p) => {
        const img = getPrimaryProductImage(p);
        if (img) urls.push(getOptimizedProductImageUrl(img, 480));
      });
    } else if (Array.isArray(home.noveltiesProducts)) {
      home.noveltiesProducts.slice(0, maxItems).forEach((p) => {
        if (!p.hideImage && p.imageUrl) urls.push(getOptimizedProductImageUrl(p.imageUrl, 480));
      });
    }
  }

  if (isVisible('vitrine') && Array.isArray(home.products)) {
    home.products.slice(0, 4).forEach((p) => {
      if (!p.hideImage && p.imageUrl) urls.push(getOptimizedProductImageUrl(p.imageUrl, 480));
    });
  }

  // Also include images from visible custom blocks (e.g., duplicated hero/novelties/vitrine/banner)
  if (Array.isArray(home.customBlocks)) {
    for (const block of home.customBlocks) {
      if (!block || !block.id || !isVisible(block.id)) continue;
      if (block.heroImageUrl && !block.hideHeroImage) urls.push(block.heroImageUrl);
      if (block.type === 'novelties') {
        const maxItems = Math.max(1, Math.min(12, Number(block.noveltiesMaxItems || 4)));
        if (sortedNovelties.length > 0) {
          sortedNovelties.slice(0, maxItems).forEach((p) => {
            const img = getPrimaryProductImage(p);
            if (img) urls.push(getOptimizedProductImageUrl(img, 480));
          });
        }
      }
      if (Array.isArray(block.products)) {
        block.products.slice(0, 4).forEach((p) => {
          if (!p.hideImage && p.imageUrl) urls.push(getOptimizedProductImageUrl(p.imageUrl, 480));
        });
      }
    }
  }

  return urls;
}

export function extractShopCriticalImageUrls(
  shopProducts: ShopProduct[],
  selectedProductSlug?: string | null
): string[] {
  const active = (shopProducts || []).filter((p) => p && p.status === 'active' && !p.isGiftCard);
  if (selectedProductSlug) {
    const clean = selectedProductSlug.trim().toLowerCase();
    const matched = active.find(
      (p) => (p.slug || '').toLowerCase() === clean || p.id.toLowerCase() === clean
    );
    if (matched) {
      const imgs: string[] = [];
      const primary = getPrimaryProductImage(matched);
      if (primary) imgs.push(getOptimizedProductImageUrl(primary, 900));
      if (Array.isArray(matched.galleryUrls)) {
        matched.galleryUrls.slice(0, 3).forEach((u) => {
          const opt = getOptimizedProductImageUrl(u, 200);
          if (opt && !imgs.includes(opt)) imgs.push(opt);
        });
      }
      return imgs;
    }
  }
  return active
    .slice(0, 12)
    .map((p) => getOptimizedProductImageUrl(getPrimaryProductImage(p), 480))
    .filter(Boolean);
}

export async function fetchFastShopSettingsViaRest(
  timeoutMs: number = 7000
): Promise<ShopStoreSettings | null> {
  return fetchFirestoreDocViaRest<ShopStoreSettings>('shop_settings', 'default', { timeoutMs });
}

export interface PublicSiteSnapshotResponse {
  ok: boolean;
  fetchedAt?: number;
  stale?: boolean;
  homeSettings?: HomePageSettings | null;
  shopSettings?: ShopStoreSettings | null;
  shopProducts?: ShopProduct[] | null;
  mailClubSettings?: any | null;
  contactSettings?: any | null;
  adventSettings?: any | null;
}

/**
 * Fetches the shared Edge/Server-cached public storefront snapshot (/api/public-snapshot).
 * Protects Firestore read quotas across all visitors AND automatically serves the last known
 * good published storefront if Firestore is temporarily unreachable or over quota.
 */
export async function fetchPublicSnapshotFromServer(
  timeoutMs: number = 5500
): Promise<PublicSiteSnapshotResponse | null> {
  if (typeof window === 'undefined') return null;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch('/api/public-snapshot', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller?.signal,
    });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) return null;
    const json = (await res.json()) as PublicSiteSnapshotResponse;
    if (!json || !json.ok) return null;
    return json;
  } catch {
    return null;
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

/**
 * Notifies the server/Edge cache to refresh its public snapshot after an admin save.
 * Requires a valid admin Firebase ID token; silently ignored if unavailable.
 */
export async function invalidateServerPublicSnapshot(
  getIdToken: () => Promise<string | null | undefined>
): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const token = await getIdToken();
    if (!token) return;
    await fetch('/api/public-snapshot/invalidate', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
  } catch {
    // Non-blocking
  }
}

