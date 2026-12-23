import { getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  inMemoryPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { auth } from '../firebase';

const GA4_SECONDARY_APP_NAME = 'sk-ga4-oauth-isolated';
const GA4_SESSION_STORAGE_KEY = 'sk_ga4_oauth_session_v1';
const GA4_CACHE_STORAGE_KEY = 'sk_ga4_today_cache_v1';
const GA4_PERIOD_CACHE_PREFIX = 'sk_ga4_period_cache_v1_';

function getIsolatedGa4Auth() {
  const existing = getApps().find((a) => a.name === GA4_SECONDARY_APP_NAME);
  const ga4App = existing || initializeApp(auth.app.options, GA4_SECONDARY_APP_NAME);
  return getAuth(ga4App);
}

interface StoredGa4Token {
  accessToken: string;
  email?: string;
  expiresAt: number;
}

export type Ga4ErrorCode =
  | 'NOT_CONFIGURED'
  | 'API_DISABLED'
  | 'PERMISSION_DENIED'
  | 'PROPERTY_NOT_FOUND'
  | 'AUTH_EXPIRED'
  | 'NETWORK_ERROR';

export interface Ga4TodayVisitorsResult {
  ok: boolean;
  totalUsers: number;
  activeUsers: number;
  screenPageViews: number;
  fetchedAt: number;
  source?: 'ga4_oauth' | 'ga4_service_account';
  needsConnection?: boolean;
  error?: string;
  errorCode?: Ga4ErrorCode;
  activationUrl?: string;
  connectedEmail?: string;
  discoveredPropertyId?: string;
  discoveredPropertyName?: string;
}

export interface Ga4DailyPoint {
  date: string; // YYYY-MM-DD
  uniqueVisitors: number;
  sessions: number;
  pageViews: number;
}

export interface Ga4PeriodStatsResult {
  ok: boolean;
  startDate: string;
  endDate: string;
  visitors: number;
  activeUsers: number;
  sessions: number;
  pageViews: number;
  avgDurationSec: number;
  bounceRate: number; // 0..100
  engagedRate: number; // 0..100
  byDate: Ga4DailyPoint[];
  sources: Record<string, number>;
  devices: Record<string, number>;
  browserMap: Record<string, number>;
  pageCounts: Record<string, number>;
  fetchedAt: number;
  source?: 'ga4_oauth' | 'ga4_service_account';
  needsConnection?: boolean;
  error?: string;
  errorCode?: Ga4ErrorCode;
  activationUrl?: string;
  connectedEmail?: string;
  discoveredPropertyId?: string;
  discoveredPropertyName?: string;
}

let authCleanupInitialized = false;
function ensureAuthSignOutListener(): void {
  if (authCleanupInitialized || typeof window === 'undefined') return;
  authCleanupInitialized = true;
  let hadSignedInUser = Boolean(auth.currentUser);
  try {
    onAuthStateChanged(auth, (user) => {
      if (user) {
        hadSignedInUser = true;
      } else if (hadSignedInUser) {
        hadSignedInUser = false;
        clearStoredGa4OAuthToken();
      }
    });
  } catch {
    // ignore
  }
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
  ensureAuthSignOutListener();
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
    for (let i = window.sessionStorage.length - 1; i >= 0; i -= 1) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(GA4_PERIOD_CACHE_PREFIX)) {
        window.sessionStorage.removeItem(k);
      }
    }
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
  ensureAuthSignOutListener();
  try {
    // Use an isolated secondary Firebase Auth instance in memory so signing into GA4
    // with a different Google account (e.g. GA4 owner account) NEVER signs out the main admin session.
    const ga4Auth = getIsolatedGa4Auth();
    await setPersistence(ga4Auth, inMemoryPersistence);

    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/analytics.readonly');
    provider.setCustomParameters({
      prompt: 'consent select_account',
      include_granted_scopes: 'true',
    });
    const result = await signInWithPopup(ga4Auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken;
    const ga4Email = result.user?.email || undefined;

    // Immediately clear the isolated secondary auth session; we only keep the OAuth token in sessionStorage
    void signOut(ga4Auth).catch(() => {});

    if (!accessToken) {
      return {
        ok: false,
        error: 'Aucun jeton Google Analytics reçu après la connexion Google.',
      };
    }
    const stored: StoredGa4Token = {
      accessToken,
      email: ga4Email,
      expiresAt: Date.now() + 50 * 60 * 1000,
    };
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(GA4_SESSION_STORAGE_KEY, JSON.stringify(stored));
        window.sessionStorage.removeItem(GA4_CACHE_STORAGE_KEY);
        for (let i = window.sessionStorage.length - 1; i >= 0; i -= 1) {
          const k = window.sessionStorage.key(i);
          if (k && k.startsWith(GA4_PERIOD_CACHE_PREFIX)) {
            window.sessionStorage.removeItem(k);
          }
        }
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

function readCachedPeriodReport(
  propertyId: string,
  startDate: string,
  endDate: string
): Ga4PeriodStatsResult | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(
      `${GA4_PERIOD_CACHE_PREFIX}${propertyId}_${startDate}_${endDate}`
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Ga4PeriodStatsResult;
    if (parsed?.ok && Date.now() - parsed.fetchedAt < 120_000) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

function writeCachedPeriodReport(
  propertyId: string,
  startDate: string,
  endDate: string,
  result: Ga4PeriodStatsResult
): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      `${GA4_PERIOD_CACHE_PREFIX}${propertyId}_${startDate}_${endDate}`,
      JSON.stringify(result)
    );
  } catch {
    // ignore
  }
}

function extractUrlFromText(text: string): string | undefined {
  const m = text.match(/https:\/\/console\.(?:developers|cloud)\.google\.com\/[^\s"']+/i);
  return m ? m[0].replace(/[.,;)]+$/, '') : undefined;
}

function interpretGa4ApiError(
  status: number,
  rawMessage: string,
  propertyId: string,
  connectedEmail?: string
): { error: string; errorCode: Ga4ErrorCode; activationUrl?: string } {
  const msg = String(rawMessage || '');
  const lower = msg.toLowerCase();
  const activationUrl = extractUrlFromText(msg);

  if (status === 401) {
    return {
      errorCode: 'AUTH_EXPIRED',
      error: 'Ta session Google Analytics a expiré. Clique sur « Connecter Google GA4 » pour la renouveler.',
    };
  }

  if (
    lower.includes('has not been used in project') ||
    lower.includes('is disabled') ||
    lower.includes('service_disabled')
  ) {
    return {
      errorCode: 'API_DISABLED',
      activationUrl:
        activationUrl ||
        'https://console.cloud.google.com/apis/library/analyticsdata.googleapis.com',
      error:
        'L’API « Google Analytics Data API » doit être activée une seule fois dans Google Cloud Console pour afficher tes stats Google Analytics ici.',
    };
  }

  if (
    status === 404 ||
    lower.includes('not found') ||
    lower.includes('invalid property') ||
    lower.includes('precondition')
  ) {
    return {
      errorCode: 'PROPERTY_NOT_FOUND',
      error: `La propriété GA4 n°${propertyId} ne répond pas (précondition ou ID invalide). Vérifie dans GA4 → Administration → Paramètres de la propriété → Détails de la propriété que tu as bien saisi l’ID de propriété numérique (et non l’ID de flux).`,
    };
  }

  if (status === 403 || lower.includes('permission') || lower.includes('sufficient permissions')) {
    const emailLabel = connectedEmail ? ` (${connectedEmail})` : '';
    return {
      errorCode: 'PERMISSION_DENIED',
      error: `Le compte Google connecté${emailLabel} n’a pas accès à la propriété GA4 n°${propertyId}. Vérifie que tu as choisi le bon compte Google GA4 et que le numéro saisi est bien l’ID de propriété (GA4 → Admin → Détails de la propriété, pas l’ID de flux).`,
    };
  }

  return {
    errorCode: 'NETWORK_ERROR',
    error: msg || `Erreur Google Analytics Data API (${status}).`,
  };
}

/**
 * Best-effort auto-discovery via GA4 Admin API using the same analytics.readonly OAuth token.
 * Useful if the user pasted a Stream ID or Account ID instead of the numeric GA4 Property ID.
 */
async function tryDiscoverGa4PropertyId(
  accessToken: string,
  measurementIdHint?: string
): Promise<{ propertyId: string; displayName?: string } | null> {
  try {
    const resp = await fetch('https://analyticsadmin.googleapis.com/v1beta/accountSummaries', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!resp.ok) return null;
    const data: any = await resp.json().catch(() => ({}));
    const summaries = Array.isArray(data?.accountSummaries) ? data.accountSummaries : [];
    const properties: Array<{ propertyId: string; displayName: string }> = [];
    for (const acc of summaries) {
      const propSums = Array.isArray(acc?.propertySummaries) ? acc.propertySummaries : [];
      for (const p of propSums) {
        const cleanId = normalizeGaPropertyId(p?.property);
        if (isValidGaPropertyId(cleanId)) {
          properties.push({
            propertyId: cleanId,
            displayName: String(p?.displayName || ''),
          });
        }
      }
    }
    if (properties.length === 0) return null;

    const cleanHint = String(measurementIdHint || '').trim().toUpperCase();
    if (cleanHint) {
      for (const prop of properties.slice(0, 8)) {
        try {
          const dsResp = await fetch(
            `https://analyticsadmin.googleapis.com/v1beta/properties/${encodeURIComponent(prop.propertyId)}/dataStreams`,
            { headers: { Authorization: `Bearer ${accessToken}` } }
          );
          if (!dsResp.ok) continue;
          const dsData: any = await dsResp.json().catch(() => ({}));
          const streams = Array.isArray(dsData?.dataStreams) ? dsData.dataStreams : [];
          const matched = streams.some(
            (s: any) =>
              String(s?.webStreamData?.measurementId || '').trim().toUpperCase() === cleanHint
          );
          if (matched) {
            return prop;
          }
        } catch {
          // continue checking
        }
      }
    }

    const stickyMatch = properties.find((p) => p.displayName.toLowerCase().includes('sticky'));
    if (stickyMatch) return stickyMatch;
    if (properties.length === 1) return properties[0];
    return null;
  } catch {
    return null;
  }
}

export function buildGa4BatchReportBody(startDate: string, endDate: string) {
  const dateRanges = [{ startDate, endDate }];
  return {
    requests: [
      {
        dateRanges,
        dimensions: [{ name: 'date' }],
        metrics: [
          { name: 'totalUsers' },
          { name: 'activeUsers' },
          { name: 'sessions' },
          { name: 'screenPageViews' },
          { name: 'averageSessionDuration' },
          { name: 'bounceRate' },
          { name: 'engagementRate' },
        ],
        metricAggregations: ['TOTAL'],
        orderBys: [{ dimension: { dimensionName: 'date' } }],
        limit: 400,
      },
      {
        dateRanges,
        dimensions: [{ name: 'sessionSourceMedium' }],
        metrics: [{ name: 'sessions' }],
        orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
        limit: 10,
      },
      {
        dateRanges,
        dimensions: [{ name: 'deviceCategory' }],
        metrics: [{ name: 'sessions' }],
        orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
        limit: 6,
      },
      {
        dateRanges,
        dimensions: [{ name: 'browser' }],
        metrics: [{ name: 'sessions' }],
        orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
        limit: 8,
      },
      {
        dateRanges,
        dimensions: [{ name: 'pagePath' }],
        metrics: [{ name: 'screenPageViews' }],
        orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
        limit: 12,
      },
    ],
  };
}

function formatGa4Date(raw: string): string {
  const s = String(raw || '').trim();
  if (/^\d{8}$/.test(s)) {
    return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  }
  return s;
}

function formatDeviceLabelFr(raw: string): string {
  const lower = String(raw || '').trim().toLowerCase();
  if (lower === 'mobile') return 'Mobile';
  if (lower === 'desktop') return 'Ordinateur';
  if (lower === 'tablet') return 'Tablette';
  return raw || 'Autre';
}

function formatSourceLabelFr(raw: string): string {
  const s = String(raw || '').trim();
  if (!s || s === '(direct) / (none)') return 'Accès direct';
  if (s === '(not set)') return 'Non renseigné';
  return s;
}

function parseDimMetricMap(
  report: any,
  transformKey?: (k: string) => string
): Record<string, number> {
  const out: Record<string, number> = {};
  const rows = Array.isArray(report?.rows) ? report.rows : [];
  for (const r of rows) {
    const rawKey = String(r?.dimensionValues?.[0]?.value || '').trim();
    const key = transformKey ? transformKey(rawKey) : rawKey || 'Autre';
    const val = Number(r?.metricValues?.[0]?.value || 0);
    if (Number.isFinite(val) && val > 0) {
      out[key] = (out[key] || 0) + val;
    }
  }
  return out;
}

export function parseGa4BatchReportResponse(
  data: any,
  startDate: string,
  endDate: string,
  source: 'ga4_oauth' | 'ga4_service_account',
  connectedEmail?: string
): Ga4PeriodStatsResult {
  const reports = Array.isArray(data?.reports) ? data.reports : [];
  const mainRep = reports[0] || {};
  const dailyRows = Array.isArray(mainRep?.rows) ? mainRep.rows : [];

  const byDate: Ga4DailyPoint[] = dailyRows
    .map((r: any) => ({
      date: formatGa4Date(r?.dimensionValues?.[0]?.value || ''),
      uniqueVisitors: Number(r?.metricValues?.[0]?.value || 0) || 0,
      sessions: Number(r?.metricValues?.[2]?.value || 0) || 0,
      pageViews: Number(r?.metricValues?.[3]?.value || 0) || 0,
    }))
    .filter((d: Ga4DailyPoint) => Boolean(d.date))
    .sort((a: Ga4DailyPoint, b: Ga4DailyPoint) => a.date.localeCompare(b.date));

  const totalsVals = Array.isArray(mainRep?.totals) && mainRep.totals[0]?.metricValues
    ? mainRep.totals[0].metricValues
    : null;

  let visitors = totalsVals ? Number(totalsVals[0]?.value || 0) : 0;
  let activeUsers = totalsVals ? Number(totalsVals[1]?.value || 0) : 0;
  let sessions = totalsVals ? Number(totalsVals[2]?.value || 0) : 0;
  let pageViews = totalsVals ? Number(totalsVals[3]?.value || 0) : 0;
  const avgDurationSec = totalsVals ? Math.round(Number(totalsVals[4]?.value || 0)) : 0;
  const rawBounce = totalsVals ? Number(totalsVals[5]?.value || 0) : 0;
  const rawEngaged = totalsVals ? Number(totalsVals[6]?.value || 0) : 0;

  if (!totalsVals && byDate.length > 0) {
    visitors = byDate.reduce((s, d) => s + d.uniqueVisitors, 0);
    activeUsers = visitors;
    sessions = byDate.reduce((s, d) => s + d.sessions, 0);
    pageViews = byDate.reduce((s, d) => s + d.pageViews, 0);
  }

  return {
    ok: true,
    startDate,
    endDate,
    visitors: Number.isFinite(visitors) ? visitors : 0,
    activeUsers: Number.isFinite(activeUsers) ? activeUsers : 0,
    sessions: Number.isFinite(sessions) ? sessions : 0,
    pageViews: Number.isFinite(pageViews) ? pageViews : 0,
    avgDurationSec: Number.isFinite(avgDurationSec) ? avgDurationSec : 0,
    bounceRate: Number.isFinite(rawBounce) ? (rawBounce <= 1 ? rawBounce * 100 : rawBounce) : 0,
    engagedRate: Number.isFinite(rawEngaged) ? (rawEngaged <= 1 ? rawEngaged * 100 : rawEngaged) : 0,
    byDate,
    sources: parseDimMetricMap(reports[1], formatSourceLabelFr),
    devices: parseDimMetricMap(reports[2], formatDeviceLabelFr),
    browserMap: parseDimMetricMap(reports[3]),
    pageCounts: parseDimMetricMap(reports[4]),
    fetchedAt: Date.now(),
    source,
    connectedEmail,
  };
}

async function queryGa4BatchReportDirect(
  propertyId: string,
  startDate: string,
  endDate: string,
  accessToken: string,
  connectedEmail?: string
): Promise<Ga4PeriodStatsResult> {
  const resp = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propertyId)}:batchRunReports`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(buildGa4BatchReportBody(startDate, endDate)),
    }
  );
  const data: any = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    if (resp.status === 401) {
      clearStoredGa4OAuthToken();
    }
    const interpreted = interpretGa4ApiError(
      resp.status,
      data?.error?.message || `Erreur GA4 (${resp.status})`,
      propertyId,
      connectedEmail
    );
    return {
      ok: false,
      startDate,
      endDate,
      visitors: 0,
      activeUsers: 0,
      sessions: 0,
      pageViews: 0,
      avgDurationSec: 0,
      bounceRate: 0,
      engagedRate: 0,
      byDate: [],
      sources: {},
      devices: {},
      browserMap: {},
      pageCounts: {},
      fetchedAt: Date.now(),
      needsConnection: resp.status === 401 || resp.status === 403,
      connectedEmail,
      error: interpreted.error,
      errorCode: interpreted.errorCode,
      activationUrl: interpreted.activationUrl,
    };
  }

  return parseGa4BatchReportResponse(data, startDate, endDate, 'ga4_oauth', connectedEmail);
}

export async function fetchGa4PeriodStats(
  propertyId: string | undefined,
  startDate: string,
  endDate: string,
  forceRefresh: boolean = false,
  measurementIdHint?: string
): Promise<Ga4PeriodStatsResult> {
  const cleanId = normalizeGaPropertyId(propertyId);
  const emptyFail = (
    error: string,
    errorCode: Ga4ErrorCode,
    needsConnection: boolean = true
  ): Ga4PeriodStatsResult => ({
    ok: false,
    startDate,
    endDate,
    visitors: 0,
    activeUsers: 0,
    sessions: 0,
    pageViews: 0,
    avgDurationSec: 0,
    bounceRate: 0,
    engagedRate: 0,
    byDate: [],
    sources: {},
    devices: {},
    browserMap: {},
    pageCounts: {},
    fetchedAt: Date.now(),
    needsConnection,
    error,
    errorCode,
  });

  if (!isValidGaPropertyId(cleanId)) {
    return emptyFail('ID de propriété GA4 manquant.', 'PROPERTY_NOT_FOUND');
  }

  if (!forceRefresh) {
    const cached = readCachedPeriodReport(cleanId, startDate, endDate);
    if (cached) return cached;
  }

  const storedToken = readStoredGa4OAuthToken();
  let directFailure: Ga4PeriodStatsResult | null = null;
  if (storedToken?.accessToken) {
    const directRes = await queryGa4BatchReportDirect(
      cleanId,
      startDate,
      endDate,
      storedToken.accessToken,
      storedToken.email
    );
    if (directRes.ok) {
      writeCachedPeriodReport(cleanId, startDate, endDate, directRes);
      return directRes;
    }

    if (
      directRes.errorCode === 'PERMISSION_DENIED' ||
      directRes.errorCode === 'PROPERTY_NOT_FOUND'
    ) {
      const discovered = await tryDiscoverGa4PropertyId(
        storedToken.accessToken,
        measurementIdHint
      );
      if (discovered && discovered.propertyId !== cleanId) {
        const retryRes = await queryGa4BatchReportDirect(
          discovered.propertyId,
          startDate,
          endDate,
          storedToken.accessToken,
          storedToken.email
        );
        if (retryRes.ok) {
          const enriched: Ga4PeriodStatsResult = {
            ...retryRes,
            discoveredPropertyId: discovered.propertyId,
            discoveredPropertyName: discovered.displayName,
          };
          writeCachedPeriodReport(discovered.propertyId, startDate, endDate, enriched);
          return enriched;
        }
      }
    }

    directFailure = directRes;
  }

  // Fallback to backend Service Account endpoint (/api/ga4/report)
  try {
    const res = await fetch('/api/ga4/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ propertyId: cleanId, startDate, endDate }),
    });
    const data: any = await res.json().catch(() => ({}));
    if (res.ok && data?.success && data?.report) {
      const parsed: Ga4PeriodStatsResult = {
        ...data.report,
        ok: true,
        fetchedAt: Date.now(),
        source: 'ga4_service_account',
      };
      writeCachedPeriodReport(cleanId, startDate, endDate, parsed);
      return parsed;
    }

    if (directFailure && directFailure.errorCode !== 'AUTH_EXPIRED') {
      return directFailure;
    }

    const isServerNotConfigured =
      res.status === 404 ||
      data?.code === 'GA4_SERVER_NOT_CONFIGURED' ||
      Boolean(data?.staticHost);

    return emptyFail(
      isServerNotConfigured
        ? 'Clique sur « Connecter Google GA4 » pour afficher directement ici tes courbes, sources, appareils et pages vues Google Analytics.'
        : data?.error || 'Connexion Google Analytics requise pour afficher les statistiques.',
      isServerNotConfigured ? 'NOT_CONFIGURED' : 'NETWORK_ERROR',
      Boolean(data?.needsConnection ?? true)
    );
  } catch (err: any) {
    if (directFailure && directFailure.errorCode !== 'AUTH_EXPIRED') {
      return directFailure;
    }
    return emptyFail(err?.message || 'Erreur réseau lors de la lecture GA4.', 'NETWORK_ERROR');
  }
}

async function queryGa4RunReportDirect(
  propertyId: string,
  accessToken: string,
  connectedEmail?: string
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
    const interpreted = interpretGa4ApiError(
      resp.status,
      data?.error?.message || `Erreur GA4 (${resp.status})`,
      propertyId,
      connectedEmail
    );
    return {
      ok: false,
      totalUsers: 0,
      activeUsers: 0,
      screenPageViews: 0,
      fetchedAt: Date.now(),
      needsConnection: resp.status === 401 || resp.status === 403,
      connectedEmail,
      error: interpreted.error,
      errorCode: interpreted.errorCode,
      activationUrl: interpreted.activationUrl,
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
    connectedEmail,
  };
}

export async function fetchGa4TodayVisitors(
  propertyId?: string,
  forceRefresh: boolean = false,
  measurementIdHint?: string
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
      errorCode: 'PROPERTY_NOT_FOUND',
      error: 'ID de propriété GA4 manquant.',
    };
  }

  if (!forceRefresh) {
    const cached = readCachedTodayReport(cleanId);
    if (cached) return cached;
  }

  const storedToken = readStoredGa4OAuthToken();
  let directFailure: Ga4TodayVisitorsResult | null = null;
  if (storedToken?.accessToken) {
    const directRes = await queryGa4RunReportDirect(
      cleanId,
      storedToken.accessToken,
      storedToken.email
    );
    if (directRes.ok) {
      writeCachedTodayReport(cleanId, directRes);
      return directRes;
    }

    if (
      directRes.errorCode === 'PERMISSION_DENIED' ||
      directRes.errorCode === 'PROPERTY_NOT_FOUND'
    ) {
      const discovered = await tryDiscoverGa4PropertyId(
        storedToken.accessToken,
        measurementIdHint
      );
      if (discovered && discovered.propertyId !== cleanId) {
        const retryRes = await queryGa4RunReportDirect(
          discovered.propertyId,
          storedToken.accessToken,
          storedToken.email
        );
        if (retryRes.ok) {
          const enriched: Ga4TodayVisitorsResult = {
            ...retryRes,
            discoveredPropertyId: discovered.propertyId,
            discoveredPropertyName: discovered.displayName,
          };
          writeCachedTodayReport(discovered.propertyId, enriched);
          return enriched;
        }
      }
    }

    directFailure = directRes;
  }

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

    if (directFailure && directFailure.errorCode !== 'AUTH_EXPIRED') {
      return directFailure;
    }

    const isServerNotConfigured =
      res.status === 404 ||
      data?.code === 'GA4_SERVER_NOT_CONFIGURED' ||
      Boolean(data?.staticHost);

    return {
      ok: false,
      totalUsers: 0,
      activeUsers: 0,
      screenPageViews: 0,
      fetchedAt: Date.now(),
      needsConnection: Boolean(data?.needsConnection ?? true),
      errorCode: isServerNotConfigured ? 'NOT_CONFIGURED' : 'NETWORK_ERROR',
      error: isServerNotConfigured
        ? 'Clique sur « Connecter Google GA4 » pour afficher directement ici tes statistiques Google Analytics.'
        : data?.error || 'Connexion Google Analytics requise pour lire les visiteurs.',
    };
  } catch (err: any) {
    if (directFailure && directFailure.errorCode !== 'AUTH_EXPIRED') {
      return directFailure;
    }
    return {
      ok: false,
      totalUsers: 0,
      activeUsers: 0,
      screenPageViews: 0,
      fetchedAt: Date.now(),
      needsConnection: true,
      errorCode: 'NETWORK_ERROR',
      error: err?.message || 'Erreur réseau lors de la lecture GA4.',
    };
  }
}

export function notifyGa4MetricsUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sk-ga4-refreshed'));
  }
}
