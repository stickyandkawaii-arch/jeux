import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth } from '../firebase';

const GA4_SESSION_STORAGE_KEY = 'sk_ga4_oauth_session_v1';
const GA4_CACHE_STORAGE_KEY = 'sk_ga4_today_cache_v1';

interface StoredGa4Token {
  accessToken: string;
  email?: string;
  expiresAt: number;
}

export interface Ga4TodayVisitorsResult {
  ok: boolean;
  totalUsers: number;
  activeUsers: number;
  screenPageViews: number;
  fetchedAt: number;
  source?: 'ga4_oauth' | 'ga4_service_account';
  needsConnection?: boolean;
  error?: string;
}

export function normalizeGaPropertyId(raw?: string): string {
  return String(raw || '')
    .trim()
    .replace(/^properties\//i, '')
    .replace(/[^\d]/g, '');
}

export function isValidGaPropertyId(raw?: string): boolean {
  const clean = normalizeGaPropertyId(raw);
  return /^\d{4,15}$/.test(clean);
}

export function readStoredGa4OAuthToken(): StoredGa4Token | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(GA4_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredGa4Token;
    if (!parsed?.accessToken || !parsed?.expiresAt || parsed.expiresAt <= Date.now() + 30_000) {
      window.sessionStorage.removeItem(GA4_SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearStoredGa4OAuthToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(GA4_SESSION_STORAGE_KEY);
    window.sessionStorage.removeItem(GA4_CACHE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export async function connectGoogleAnalyticsOAuthPopup(): Promise<{
  ok: boolean;
  accessToken?: string;
  email?: string;
  error?: string;
}> {
  try {
    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/analytics.readonly');
    provider.setCustomParameters({
      prompt: 'consent select_account',
      include_granted_scopes: 'true',
    });
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken;
    if (!accessToken) {
      return {
        ok: false,
        error: 'Aucun jeton Google Analytics reçu après la connexion Google.',
      };
    }
    const stored: StoredGa4Token = {
      accessToken,
      email: result.user?.email || undefined,
      expiresAt: Date.now() + 50 * 60 * 1000,
    };
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(GA4_SESSION_STORAGE_KEY, JSON.stringify(stored));
        window.sessionStorage.removeItem(GA4_CACHE_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
    return {
      ok: true,
      accessToken,
      email: stored.email,
    };
  } catch (err: any) {
    if (err?.code === 'auth/popup-closed-by-user') {
      return { ok: false };
    }
    if (err?.code === 'auth/popup-blocked') {
      return {
        ok: false,
        error: 'Fenêtre Google bloquée par le navigateur : autorise les popups pour connecter GA4.',
      };
    }
    return {
      ok: false,
      error: err?.message || 'Impossible de connecter le compte Google Analytics.',
    };
  }
}

function readCachedTodayReport(propertyId: string): Ga4TodayVisitorsResult | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(GA4_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { propertyId?: string; result?: Ga4TodayVisitorsResult };
    if (
      parsed?.propertyId === propertyId &&
      parsed.result?.ok &&
      Date.now() - parsed.result.fetchedAt < 120_000
    ) {
      return parsed.result;
    }
  } catch {
    // ignore
  }
  return null;
}

function writeCachedTodayReport(propertyId: string, result: Ga4TodayVisitorsResult): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      GA4_CACHE_STORAGE_KEY,
      JSON.stringify({ propertyId, result })
    );
  } catch {
    // ignore
  }
}

async function queryGa4RunReportDirect(
  propertyId: string,
  accessToken: string
): Promise<Ga4TodayVisitorsResult> {
  const resp = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propertyId)}:runReport`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        dateRanges: [{ startDate: 'today', endDate: 'today' }],
        metrics: [
          { name: 'totalUsers' },
          { name: 'activeUsers' },
          { name: 'screenPageViews' },
        ],
      }),
    }
  );
  const data: any = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    if (resp.status === 401) {
      clearStoredGa4OAuthToken();
    }
    return {
      ok: false,
      totalUsers: 0,
      activeUsers: 0,
      screenPageViews: 0,
      fetchedAt: Date.now(),
      needsConnection: resp.status === 401 || resp.status === 403,
      error: data?.error?.message || `Erreur GA4 (${resp.status})`,
    };
  }

  const rowVals = Array.isArray(data?.rows) && data.rows[0]?.metricValues
    ? data.rows[0].metricValues
    : Array.isArray(data?.totals) && data.totals[0]?.metricValues
    ? data.totals[0].metricValues
    : [];

  const totalUsers = Number(rowVals[0]?.value || 0);
  const activeUsers = Number(rowVals[1]?.value || 0);
  const screenPageViews = Number(rowVals[2]?.value || 0);

  return {
    ok: true,
    totalUsers: Number.isFinite(totalUsers) ? totalUsers : 0,
    activeUsers: Number.isFinite(activeUsers) ? activeUsers : 0,
    screenPageViews: Number.isFinite(screenPageViews) ? screenPageViews : 0,
    fetchedAt: Date.now(),
    source: 'ga4_oauth',
  };
}

export async function fetchGa4TodayVisitors(
  propertyId?: string,
  forceRefresh: boolean = false
): Promise<Ga4TodayVisitorsResult> {
  const cleanId = normalizeGaPropertyId(propertyId);
  if (!isValidGaPropertyId(cleanId)) {
    return {
      ok: false,
      totalUsers: 0,
      activeUsers: 0,
      screenPageViews: 0,
      fetchedAt: Date.now(),
      needsConnection: true,
      error: 'ID de propriété GA4 manquant.',
    };
  }

  if (!forceRefresh) {
    const cached = readCachedTodayReport(cleanId);
    if (cached) return cached;
  }

  // 1. Prefer live Google OAuth token if admin connected GA4 in this browser session
  const storedToken = readStoredGa4OAuthToken();
  if (storedToken?.accessToken) {
    const directRes = await queryGa4RunReportDirect(cleanId, storedToken.accessToken);
    if (directRes.ok) {
      writeCachedTodayReport(cleanId, directRes);
      return directRes;
    }
  }

  // 2. Fallback to backend Service Account endpoint (/api/ga4/today-visitors)
  try {
    const res = await fetch('/api/ga4/today-visitors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ propertyId: cleanId }),
    });
    const data: any = await res.json().catch(() => ({}));
    if (res.ok && data?.success) {
      const result: Ga4TodayVisitorsResult = {
        ok: true,
        totalUsers: Number(data.totalUsers || 0),
        activeUsers: Number(data.activeUsers || 0),
        screenPageViews: Number(data.screenPageViews || 0),
        fetchedAt: Date.now(),
        source: 'ga4_service_account',
      };
      writeCachedTodayReport(cleanId, result);
      return result;
    }
    return {
      ok: false,
      totalUsers: 0,
      activeUsers: 0,
      screenPageViews: 0,
      fetchedAt: Date.now(),
      needsConnection: Boolean(data?.needsConnection ?? true),
      error: data?.error || 'Connexion Google Analytics requise pour lire les visiteurs.',
    };
  } catch (err: any) {
    return {
      ok: false,
      totalUsers: 0,
      activeUsers: 0,
      screenPageViews: 0,
      fetchedAt: Date.now(),
      needsConnection: true,
      error: err?.message || 'Erreur réseau lors de la lecture GA4.',
    };
  }
}

export function notifyGa4MetricsUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sk-ga4-refreshed'));
  }
}
