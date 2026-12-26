import { auth } from '../firebase';
import type {
  TreasureHuntAdminConfig,
  TreasureHuntChestStatus,
  TreasureHuntDiscoveredItem,
  TreasureHuntPlayerState,
  TreasureHuntProductStarInfo,
} from '../types';

const PLAYER_ID_STORAGE_KEY = 'sk_treasure_hunt_player_id_v1';
const ADMIN_PREVIEW_STORAGE_KEY = 'sk_treasure_hunt_admin_preview_v1';
const HUNT_RETURN_PATH_KEY = 'sk_treasure_hunt_return_path_v1';
export const TREASURE_HUNT_UPDATED_EVENT = 'sk-treasure-hunt-updated';

export function getOrCreateTreasureHuntPlayerId(): string {
  if (typeof window === 'undefined') return 'server_preview';
  try {
    const existing = window.localStorage.getItem(PLAYER_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,80}$/.test(existing)) {
      return existing;
    }
    const bytes = new Uint8Array(9);
    if (window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    const nextId = `pl_${hex}`;
    window.localStorage.setItem(PLAYER_ID_STORAGE_KEY, nextId);
    return nextId;
  } catch {
    return `pl_${Date.now().toString(36)}`;
  }
}

export function getTreasureHuntAdminPreviewPreference(): boolean | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.sessionStorage.getItem(ADMIN_PREVIEW_STORAGE_KEY);
    if (val === '1') return true;
    if (val === '0') return false;
    return null;
  } catch {
    return null;
  }
}

export function getTreasureHuntAdminPreviewFlag(): boolean {
  return getTreasureHuntAdminPreviewPreference() === true;
}

export function setTreasureHuntAdminPreviewFlag(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(ADMIN_PREVIEW_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function rememberTreasureHuntReturnPath(path?: string): void {
  if (typeof window === 'undefined') return;
  try {
    const p = (path || window.location.pathname || '/').trim() || '/';
    window.sessionStorage.setItem(HUNT_RETURN_PATH_KEY, p);
  } catch {
    // ignore storage errors
  }
}

export function getTreasureHuntReturnPath(): string {
  if (typeof window === 'undefined') return '/';
  try {
    return window.sessionStorage.getItem(HUNT_RETURN_PATH_KEY) || '/';
  } catch {
    return '/';
  }
}

export function notifyTreasureHuntUpdated(state?: TreasureHuntPlayerState | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent(TREASURE_HUNT_UPDATED_EVENT, { detail: state || null })
    );
  } catch {
    // ignore event errors
  }
}

async function getAuthHeaders(includeJson = false): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Guest user or token unavailable
  }
  return headers;
}

export async function fetchTreasureHuntState(options?: {
  huntId?: string;
  adminPreview?: boolean;
}): Promise<TreasureHuntPlayerState | null> {
  const playerId = getOrCreateTreasureHuntPlayerId();
  const params = new URLSearchParams({ playerId });
  if (options?.huntId) params.set('huntId', options.huntId);
  if (options?.adminPreview) params.set('adminPreview', '1');
  const headers = await getAuthHeaders(false);
  const res = await fetch(`/api/treasure-hunt/state?${params.toString()}`, {
    headers,
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return data?.success && data?.state ? (data.state as TreasureHuntPlayerState) : null;
}

export async function requestTreasureHuntHint(params: {
  day: number;
  huntId?: string;
  adminPreview?: boolean;
}): Promise<{ hint: string; state?: TreasureHuntPlayerState } | { error: string }> {
  const playerId = getOrCreateTreasureHuntPlayerId();
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/treasure-hunt/hint', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      day: params.day,
      huntId: params.huntId,
      playerId,
      adminPreview: Boolean(params.adminPreview),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    return { error: data?.error || 'Impossible de révéler cet indice.' };
  }
  if (data.state) notifyTreasureHuntUpdated(data.state);
  return { hint: String(data.hint || ''), state: data.state };
}

export async function checkProductTreasureStar(params: {
  productId: string;
  slug?: string;
  altProductId?: string;
  altSlug?: string;
  huntId?: string;
  adminPreview?: boolean;
}): Promise<TreasureHuntProductStarInfo> {
  const playerId = getOrCreateTreasureHuntPlayerId();
  const qs = new URLSearchParams({
    playerId,
    productId: params.productId || '',
    slug: params.slug || '',
  });
  if (params.altProductId) qs.set('altProductId', params.altProductId);
  if (params.altSlug) qs.set('altSlug', params.altSlug);
  if (params.huntId) qs.set('huntId', params.huntId);
  if (params.adminPreview) qs.set('adminPreview', '1');

  const headers = await getAuthHeaders(false);
  const res = await fetch(`/api/treasure-hunt/product-star?${qs.toString()}`, {
    headers,
    cache: 'no-store',
  });
  if (!res.ok) return { showStar: false };
  const data = await res.json().catch(() => null);
  if (!data?.success) return { showStar: false };
  return {
    showStar: Boolean(data.showStar),
    huntId: data.huntId,
    alreadyFound: Boolean(data.alreadyFound),
    day: typeof data.day === 'number' ? data.day : undefined,
    answer: typeof data.answer === 'string' ? data.answer : undefined,
    foundCount: typeof data.foundCount === 'number' ? data.foundCount : undefined,
    totalDays: typeof data.totalDays === 'number' ? data.totalDays : undefined,
  };
}

export async function claimProductTreasureStar(params: {
  productId: string;
  slug?: string;
  altProductId?: string;
  altSlug?: string;
  huntId?: string;
  adminPreview?: boolean;
}): Promise<
  | {
      success: true;
      alreadyFound: boolean;
      discovery: TreasureHuntDiscoveredItem;
      newlyReadyChests: number[];
      state: TreasureHuntPlayerState;
    }
  | { success: false; error: string }
> {
  const playerId = getOrCreateTreasureHuntPlayerId();
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/treasure-hunt/claim', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      productId: params.productId,
      slug: params.slug,
      altProductId: params.altProductId,
      altSlug: params.altSlug,
      huntId: params.huntId,
      playerId,
      adminPreview: Boolean(params.adminPreview),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    return {
      success: false,
      error: data?.error || 'Impossible de valider cette étoile dorée.',
    };
  }
  if (data.state) notifyTreasureHuntUpdated(data.state);
  return {
    success: true,
    alreadyFound: Boolean(data.alreadyFound),
    discovery: data.discovery,
    newlyReadyChests: Array.isArray(data.newlyReadyChests) ? data.newlyReadyChests : [],
    state: data.state,
  };
}

export async function unlockTreasureHuntChest(params: {
  foundThreshold: number;
  huntId?: string;
  adminPreview?: boolean;
}): Promise<
  | {
      success: true;
      newlyUnlocked: boolean;
      chest: TreasureHuntChestStatus;
      state: TreasureHuntPlayerState;
    }
  | { success: false; error: string }
> {
  const playerId = getOrCreateTreasureHuntPlayerId();
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/treasure-hunt/unlock-chest', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      foundThreshold: params.foundThreshold,
      huntId: params.huntId,
      playerId,
      adminPreview: Boolean(params.adminPreview),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    return {
      success: false,
      error: data?.error || 'Impossible d’ouvrir ce coffre pour le moment.',
    };
  }
  if (data.state) notifyTreasureHuntUpdated(data.state);
  return {
    success: true,
    newlyUnlocked: Boolean(data.newlyUnlocked),
    chest: data.chest,
    state: data.state,
  };
}

export interface TreasureHuntAdminListEntry {
  huntId: string;
  label: string;
  active: boolean;
  targetsCount: number;
  updatedAt: number;
}

export interface TreasureHuntAdminPayload {
  activeHuntId: string;
  config: TreasureHuntAdminConfig;
  hunts: TreasureHuntAdminListEntry[];
  stats: {
    playersCount: number;
    totalDiscoveries: number;
    issuedCodesCount: number;
    usedCodesCount: number;
  };
}

export async function fetchAdminTreasureHuntConfig(
  huntId?: string
): Promise<TreasureHuntAdminPayload | null> {
  const headers = await getAuthHeaders(false);
  const qs = huntId ? `?huntId=${encodeURIComponent(huntId)}` : '';
  const res = await fetch(`/api/treasure-hunt/admin/config${qs}`, {
    headers,
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  if (!data?.success || !data?.config) return null;
  return {
    activeHuntId: data.activeHuntId,
    config: data.config,
    hunts: Array.isArray(data.hunts) ? data.hunts : [],
    stats: data.stats || {
      playersCount: 0,
      totalDiscoveries: 0,
      issuedCodesCount: 0,
      usedCodesCount: 0,
    },
  };
}

export async function saveAdminTreasureHuntConfig(
  config: TreasureHuntAdminConfig,
  setActive: boolean = true
): Promise<{ success: true; config: TreasureHuntAdminConfig } | { success: false; error: string }> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/treasure-hunt/admin/config', {
    method: 'POST',
    headers,
    body: JSON.stringify({ config, setActive }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    return {
      success: false,
      error: data?.error || 'Erreur lors de la sauvegarde de la configuration secrète.',
    };
  }
  return { success: true, config: data.config };
}

export async function resetAdminTreasureHuntProgress(
  huntId?: string
): Promise<TreasureHuntPlayerState | null> {
  const playerId = getOrCreateTreasureHuntPlayerId();
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/treasure-hunt/admin/reset-progress', {
    method: 'POST',
    headers,
    body: JSON.stringify({ huntId, playerId }),
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  if (data?.success && data?.state) {
    notifyTreasureHuntUpdated(data.state);
    return data.state as TreasureHuntPlayerState;
  }
  return null;
}

export function formatIsoExpiryFr(iso?: string): string {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso;
  // Exclusive midnight -> display the previous day inclusive for human clarity (e.g. 2027-01-18T00:00 -> 17 janvier 2027)
  const d = new Date(ts - 1000);
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Europe/Paris',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
  } catch {
    return d.toLocaleDateString('fr-FR');
  }
}
