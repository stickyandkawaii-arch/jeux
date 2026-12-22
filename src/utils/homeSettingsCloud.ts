import { doc, getDoc, getDocFromServer, setDoc } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { auth, db, deserializeFromFirestore, sanitizeForFirestore } from '../firebase';
import { HomeCustomBlock, HomePageSettings } from '../types';
import { DEFAULT_HOME_SETTINGS } from '../data/defaultHomeSettings';
import { recompressDataUrlToFastWebp } from './imageUpload';

export interface HomeCloudSaveResult {
  cloudSaved: boolean;
  notAuthed?: boolean;
  error?: string;
  bytes?: number;
}

const ALLOWED_HOME_TOP_LEVEL_KEYS: Array<keyof HomePageSettings> = [
  'seasonalTheme',
  'showSnowfall',
  'heroEyebrow',
  'heroTitle',
  'heroSubtitle',
  'heroPrimaryCtaLabel',
  'heroPrimaryCtaUrl',
  'heroSecondaryCtaLabel',
  'heroSecondaryCtaAction',
  'heroSecondaryCtaUrl',
  'heroImageUrl',
  'hideHeroImage',
  'heroImagePosition',
  'vitrineEyebrow',
  'vitrineTitle',
  'vitrineSubtitle',
  'showGarland',
  'enablePriceTagSwing',
  'products',
  'shopAllLabel',
  'shopAllUrl',
  'noveltiesEyebrow',
  'noveltiesTitle',
  'noveltiesSubtitle',
  'noveltiesColumns',
  'noveltiesMaxItems',
  'noveltiesCtaLabel',
  'noveltiesCtaUrl',
  'noveltiesProducts',
  'adventBlockBadge',
  'adventBlockTitle',
  'adventBlockCtaLabel',
  'adventDoorSequence',
  'giftFinderByTheme',
  'pillarsTitle',
  'pillars',
  'spacesTitle',
  'spacesSubtitle',
  'universeCards',
  'customBlocks',
  'sectionsOrder',
  'hiddenSections',
  'sectionSchedules',
  'updatedAt',
];

const clampStr = (val: unknown, maxLen: number): string | undefined => {
  if (typeof val !== 'string') return undefined;
  return val.length > maxLen ? val.slice(0, maxLen) : val;
};

const utf8ByteLength = (str: string): number => {
  try {
    return new TextEncoder().encode(str).length;
  } catch {
    return str.length * 2;
  }
};

/**
 * Compresses embedded data URL images inside HomePageSettings when the total
 * document approaches Firestore's 1 MB hard limit.
 */
const compressHomeSettingsImages = async (
  settings: HomePageSettings,
  maxDim: number,
  quality: number
): Promise<HomePageSettings> => {
  const next: HomePageSettings = JSON.parse(JSON.stringify(settings));

  if (typeof next.heroImageUrl === 'string' && next.heroImageUrl.startsWith('data:image/')) {
    next.heroImageUrl = await recompressDataUrlToFastWebp(next.heroImageUrl, maxDim, quality);
  }

  if (Array.isArray(next.products)) {
    for (let i = 0; i < next.products.length; i++) {
      const p = next.products[i];
      if (p && typeof p.imageUrl === 'string' && p.imageUrl.startsWith('data:image/')) {
        p.imageUrl = await recompressDataUrlToFastWebp(p.imageUrl, Math.min(maxDim, 640), quality);
      }
    }
  }

  if (Array.isArray(next.noveltiesProducts)) {
    for (let i = 0; i < next.noveltiesProducts.length; i++) {
      const p = next.noveltiesProducts[i];
      if (p && typeof p.imageUrl === 'string' && p.imageUrl.startsWith('data:image/')) {
        p.imageUrl = await recompressDataUrlToFastWebp(p.imageUrl, Math.min(maxDim, 640), quality);
      }
    }
  }

  if (Array.isArray(next.universeCards)) {
    for (let i = 0; i < next.universeCards.length; i++) {
      const card = next.universeCards[i] as unknown as { imageUrl?: string };
      if (card && typeof card.imageUrl === 'string' && card.imageUrl.startsWith('data:image/')) {
        card.imageUrl = await recompressDataUrlToFastWebp(card.imageUrl, Math.min(maxDim, 640), quality);
      }
    }
  }

  if (Array.isArray(next.customBlocks)) {
    for (let i = 0; i < next.customBlocks.length; i++) {
      const blk = next.customBlocks[i] as HomeCustomBlock & {
        communityPhotos?: Array<{ imageUrl?: string }>;
      };
      if (!blk) continue;
      if (typeof blk.heroImageUrl === 'string' && blk.heroImageUrl.startsWith('data:image/')) {
        blk.heroImageUrl = await recompressDataUrlToFastWebp(blk.heroImageUrl, maxDim, quality);
      }
      if (Array.isArray(blk.products)) {
        for (const p of blk.products) {
          if (p && typeof p.imageUrl === 'string' && p.imageUrl.startsWith('data:image/')) {
            p.imageUrl = await recompressDataUrlToFastWebp(p.imageUrl, Math.min(maxDim, 640), quality);
          }
        }
      }
      if (Array.isArray(blk.noveltiesProducts)) {
        for (const p of blk.noveltiesProducts) {
          if (p && typeof p.imageUrl === 'string' && p.imageUrl.startsWith('data:image/')) {
            p.imageUrl = await recompressDataUrlToFastWebp(p.imageUrl, Math.min(maxDim, 640), quality);
          }
        }
      }
      if (Array.isArray(blk.universeCards)) {
        for (const rawCard of blk.universeCards) {
          const c = rawCard as unknown as { imageUrl?: string };
          if (c && typeof c.imageUrl === 'string' && c.imageUrl.startsWith('data:image/')) {
            c.imageUrl = await recompressDataUrlToFastWebp(c.imageUrl, Math.min(maxDim, 640), quality);
          }
        }
      }
      if (Array.isArray(blk.communityPhotos)) {
        for (const ph of blk.communityPhotos) {
          if (ph && typeof ph.imageUrl === 'string' && ph.imageUrl.startsWith('data:image/')) {
            ph.imageUrl = await recompressDataUrlToFastWebp(ph.imageUrl, Math.min(maxDim, 520), quality);
          }
        }
      }
      if (
        blk.interactiveAdventureConfig &&
        typeof blk.interactiveAdventureConfig.imageUrl === 'string' &&
        blk.interactiveAdventureConfig.imageUrl.startsWith('data:image/')
      ) {
        blk.interactiveAdventureConfig.imageUrl = await recompressDataUrlToFastWebp(
          blk.interactiveAdventureConfig.imageUrl,
          maxDim,
          quality
        );
      }
    }
  }

  return next;
};

/**
 * Strictly shapes a HomePageSettings object so it always passes Firestore security
 * rules (both existing deployed rules and expanded rules) without ever failing silently.
 */
export const buildFirestoreSafeHomeSettings = (
  raw: HomePageSettings
): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  const src = raw as unknown as Record<string, unknown>;

  for (const key of ALLOWED_HOME_TOP_LEVEL_KEYS) {
    if (src[key] !== undefined) {
      out[key] = src[key];
    }
  }

  // Required fields with strict deployed Firestore bounds
  const heroTitle = clampStr(out.heroTitle, 240)?.trim() || DEFAULT_HOME_SETTINGS.heroTitle;
  const heroSubtitle = clampStr(out.heroSubtitle, 1200) ?? DEFAULT_HOME_SETTINGS.heroSubtitle;
  const vitrineTitle = clampStr(out.vitrineTitle, 240)?.trim() || DEFAULT_HOME_SETTINGS.vitrineTitle;

  out.heroTitle = heroTitle;
  out.heroSubtitle = heroSubtitle;
  out.vitrineTitle = vitrineTitle;

  // products must have 1..12 map items under deployed rules
  const rawProducts = Array.isArray(out.products) ? out.products.filter((p) => p && typeof p === 'object') : [];
  out.products = (rawProducts.length > 0 ? rawProducts : DEFAULT_HOME_SETTINGS.products).slice(0, 12);

  // Validate enums strictly
  if (out.seasonalTheme !== 'christmas_winter' && out.seasonalTheme !== 'classic') {
    out.seasonalTheme = 'christmas_winter';
  }
  if (
    out.heroSecondaryCtaAction !== undefined &&
    !['mailclub', 'poste', 'games', 'advent', 'url', 'none'].includes(String(out.heroSecondaryCtaAction))
  ) {
    out.heroSecondaryCtaAction = 'mailclub';
  }
  if (out.heroImagePosition !== undefined && out.heroImagePosition !== 'right' && out.heroImagePosition !== 'left') {
    out.heroImagePosition = 'right';
  }
  if (
    out.adventDoorSequence !== undefined &&
    out.adventDoorSequence !== 'sequential' &&
    out.adventDoorSequence !== 'scrambled'
  ) {
    out.adventDoorSequence = 'sequential';
  }

  // Clamp optional strings to deployed Firestore limits
  const stringLimits: Array<[string, number]> = [
    ['heroEyebrow', 160],
    ['heroPrimaryCtaLabel', 120],
    ['heroPrimaryCtaUrl', 600],
    ['heroSecondaryCtaLabel', 120],
    ['heroSecondaryCtaUrl', 600],
    ['heroImageUrl', 780000],
    ['vitrineEyebrow', 160],
    ['vitrineSubtitle', 600],
    ['shopAllLabel', 160],
    ['shopAllUrl', 600],
    ['noveltiesEyebrow', 160],
    ['noveltiesTitle', 240],
    ['noveltiesSubtitle', 600],
    ['noveltiesCtaLabel', 160],
    ['noveltiesCtaUrl', 600],
    ['adventBlockBadge', 160],
    ['adventBlockTitle', 300],
    ['adventBlockCtaLabel', 160],
    ['pillarsTitle', 240],
    ['spacesTitle', 240],
    ['spacesSubtitle', 600],
  ];
  for (const [field, maxLen] of stringLimits) {
    if (field in out) {
      if (typeof out[field] === 'string') {
        out[field] = clampStr(out[field], maxLen);
      } else {
        delete out[field];
      }
    }
  }

  // Clamp numeric fields
  if ('noveltiesColumns' in out) {
    const n = Number(out.noveltiesColumns);
    out.noveltiesColumns = n >= 2 && n <= 4 ? n : 4;
  }
  if ('noveltiesMaxItems' in out) {
    const n = Number(out.noveltiesMaxItems);
    out.noveltiesMaxItems = n >= 1 && n <= 24 ? n : 4;
  }

  // Clamp array lengths to deployed Firestore limits
  if (Array.isArray(out.noveltiesProducts)) out.noveltiesProducts = out.noveltiesProducts.slice(0, 24);
  if (Array.isArray(out.pillars)) out.pillars = out.pillars.slice(0, 8);
  if (Array.isArray(out.universeCards)) out.universeCards = out.universeCards.slice(0, 12);
  if (Array.isArray(out.customBlocks)) out.customBlocks = out.customBlocks.slice(0, 24);
  if (Array.isArray(out.sectionsOrder)) out.sectionsOrder = out.sectionsOrder.slice(0, 30);
  if (Array.isArray(out.hiddenSections)) {
    const uniqueHidden = Array.from(
      new Set(out.hiddenSections.filter((s): s is string => typeof s === 'string' && s.trim().length > 0))
    );
    out.hiddenSections = uniqueHidden.slice(0, 30);
  }

  out.updatedAt = typeof out.updatedAt === 'number' && out.updatedAt > 0 ? out.updatedAt : Date.now();

  return sanitizeForFirestore(out) as Record<string, unknown>;
};

const decodeFirestoreRestValue = (val: Record<string, any>): unknown => {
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

const fetchHomeSettingsViaRest = async (): Promise<HomePageSettings | null> => {
  try {
    if (typeof window !== 'undefined') {
      const earlyHome = (window as any).__SK_EARLY_BOOT__?.homePromise;
      if (earlyHome) {
        const json = await earlyHome.catch(() => null);
        if (json && typeof json === 'object' && json.fields) {
          const decoded: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(json.fields)) {
            decoded[k] = decodeFirestoreRestValue(v as Record<string, any>);
          }
          return deserializeFromFirestore(decoded) as unknown as HomePageSettings;
        }
      }
    }

    const projectId = (firebaseConfig as any).projectId;
    const databaseId = (firebaseConfig as any).firestoreDatabaseId || '(default)';
    const apiKey = (firebaseConfig as any).apiKey;
    if (!projectId) return null;

    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/home_settings/default${apiKey ? `?key=${encodeURIComponent(apiKey)}` : ''}`;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? window.setTimeout(() => controller.abort(), 7000) : null;

    try {
      const res = await fetch(url, {
        cache: 'no-store',
        signal: controller?.signal,
      });
      if (!res.ok) return null;
      const json = await res.json();
      if (!json || typeof json !== 'object' || !json.fields) return null;
      const decoded: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(json.fields)) {
        decoded[k] = decodeFirestoreRestValue(v as Record<string, any>);
      }
      return deserializeFromFirestore(decoded) as unknown as HomePageSettings;
    } finally {
      if (timer !== null) window.clearTimeout(timer);
    }
  } catch {
    return null;
  }
};

/**
 * Fetches the freshest home_settings/default from Firestore server first
 * via direct HTTP REST (fast cold start ~150ms), falling back to SDK getDocFromServer/getDoc.
 */
export const fetchFreshHomeSettingsFromCloud = async (): Promise<HomePageSettings | null> => {
  const viaRest = await fetchHomeSettingsViaRest();
  if (viaRest && typeof viaRest === 'object') {
    return viaRest;
  }

  const ref = doc(db, 'home_settings', 'default');
  try {
    const snap = await getDocFromServer(ref);
    if (snap.exists()) {
      return deserializeFromFirestore(snap.data()) as HomePageSettings;
    }
    return null;
  } catch {
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        return deserializeFromFirestore(snap.data()) as HomePageSettings;
      }
    } catch {
      // ignore
    }
    return null;
  }
};

export const HOME_DRAFT_DOC_ID = 'draft_v2';

const persistHomeSettingsDocToCloud = async (
  docId: string,
  settings: HomePageSettings
): Promise<HomeCloudSaveResult> => {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return {
      cloudSaved: false,
      notAuthed: true,
      error:
        'Session Google Admin non active : modification enregistrée sur cet appareil uniquement. Connectez-vous avec votre compte Google Admin pour synchroniser dans le Cloud.',
    };
  }

  try {
    let working = settings;
    let payload = buildFirestoreSafeHomeSettings(working);
    let sizeBytes = utf8ByteLength(JSON.stringify(payload));

    if (sizeBytes > 820_000) {
      working = await compressHomeSettingsImages(working, 760, 0.72);
      payload = buildFirestoreSafeHomeSettings(working);
      sizeBytes = utf8ByteLength(JSON.stringify(payload));
    }

    if (sizeBytes > 920_000) {
      working = await compressHomeSettingsImages(working, 540, 0.62);
      payload = buildFirestoreSafeHomeSettings(working);
      sizeBytes = utf8ByteLength(JSON.stringify(payload));
    }

    if (sizeBytes > 980_000) {
      return {
        cloudSaved: false,
        bytes: sizeBytes,
        error: `La page d'accueil contient trop d'images lourdes (${Math.round(sizeBytes / 1024)} Ko / limite 980 Ko). Allégez une photo puis réessayez.`,
      };
    }

    // Full overwrite (no merge: true) so deleted schedules/keys never linger on Firestore
    await setDoc(doc(db, 'home_settings', docId), payload);
    return { cloudSaved: true, bytes: sizeBytes };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[homeSettingsCloud] Firestore save failed (${docId}):`, err);
    return {
      cloudSaved: false,
      error: msg.includes('permission-denied')
        ? 'Accès refusé par Firebase : vérifiez que vous êtes connectée avec votre compte Google Admin (gruyere59@gmail.com ou stickyandkawaii@gmail.com).'
        : `Échec de l’enregistrement Cloud (${msg}).`,
    };
  }
};

/**
 * Fetches the admin-only duplicate homepage (home_settings/draft_v2).
 * Returns null if not authenticated or if the draft has not been created yet.
 */
export const fetchHomeDraftSettingsFromCloud = async (): Promise<HomePageSettings | null> => {
  if (!auth.currentUser) return null;
  const ref = doc(db, 'home_settings', HOME_DRAFT_DOC_ID);
  try {
    const snap = await getDocFromServer(ref);
    if (snap.exists()) {
      return deserializeFromFirestore(snap.data()) as HomePageSettings;
    }
    return null;
  } catch {
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        return deserializeFromFirestore(snap.data()) as HomePageSettings;
      }
    } catch {
      // ignore
    }
    return null;
  }
};

/**
 * Saves HomePageSettings to Firestore (live public home_settings/default) with full overwrite,
 * automatic image compression if approaching 900 KB, and explicit error reporting.
 */
export const saveHomeSettingsToCloud = async (
  settings: HomePageSettings
): Promise<HomeCloudSaveResult> => persistHomeSettingsDocToCloud('default', settings);

/**
 * Saves the admin-only duplicate homepage to home_settings/draft_v2.
 * Completely independent from home_settings/default.
 */
export const saveHomeDraftSettingsToCloud = async (
  settings: HomePageSettings
): Promise<HomeCloudSaveResult> => persistHomeSettingsDocToCloud(HOME_DRAFT_DOC_ID, settings);
