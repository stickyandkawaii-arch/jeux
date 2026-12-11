import { doc, increment, setDoc, db, sanitizeForFirestore } from '../firebase';
import { ShopAnalyticsConsent, ShopTrafficSourceBucket } from '../types';
import { isAdminEmail } from './categoriesAndUrls';

export const CONSENT_STORAGE_KEY = 'sticky_shop_consent_v1';
const SESSION_STORAGE_KEY = 'sticky_shop_session_v1';
const DAILY_SEEN_KEY = 'sticky_shop_daily_seen_v1';

export const DEFAULT_CONSENT: ShopAnalyticsConsent = {
  decided: false,
  necessary: true,
  analytics: false,
  marketingCartRecovery: false,
  updatedAt: 0,
};

export function readStoredConsent(): ShopAnalyticsConsent {
  if (typeof window === 'undefined') return DEFAULT_CONSENT;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return DEFAULT_CONSENT;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        decided: Boolean(parsed.decided),
        necessary: true,
        analytics: Boolean(parsed.analytics),
        marketingCartRecovery: Boolean(parsed.marketingCartRecovery),
        updatedAt: Number(parsed.updatedAt || 0),
      };
    }
  } catch (e) {}
  return DEFAULT_CONSENT;
}

export function saveStoredConsent(consent: ShopAnalyticsConsent): ShopAnalyticsConsent {
  const next: ShopAnalyticsConsent = {
    decided: true,
    necessary: true,
    analytics: Boolean(consent.analytics),
    marketingCartRecovery: Boolean(consent.marketingCartRecovery),
    updatedAt: Date.now(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent('sticky-consent-changed', { detail: next }));
    } catch (e) {}
  }
  return next;
}

export function isLikelyAutomatedBot(): boolean {
  if (typeof navigator === 'undefined') return true;
  const ua = (navigator.userAgent || '').toLowerCase();
  if (!ua) return true;
  if (/bot|crawler|spider|slurp|headless|lighthouse|pingdom|uptimerobot|prerender|phantom|puppeteer|playwright/.test(ua)) {
    return true;
  }
  if ((navigator as any).webdriver) return true;
  return false;
}

export function getParisDateKey(ts: number = Date.now()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Paris',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(ts));
    const map: Record<string, string> = {};
    parts.forEach((p) => {
      if (p.type !== 'literal') map[p.type] = p.value;
    });
    return `${map.year}-${map.month}-${map.day}`;
  } catch {
    return new Date(ts).toISOString().slice(0, 10);
  }
}

export function classifyTrafficSource(
  searchStr: string,
  referrerStr: string
): {
  source: ShopTrafficSourceBucket;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  referrerHost?: string;
} {
  let utmSource = '';
  let utmMedium = '';
  let utmCampaign = '';
  try {
    const sp = new URLSearchParams(searchStr || '');
    utmSource = (sp.get('utm_source') || '').trim().toLowerCase();
    utmMedium = (sp.get('utm_medium') || '').trim().toLowerCase();
    utmCampaign = (sp.get('utm_campaign') || '').trim().toLowerCase();
  } catch (e) {}

  let referrerHost = '';
  if (referrerStr) {
    try {
      const u = new URL(referrerStr);
      referrerHost = u.hostname.toLowerCase().replace(/^www\./, '');
      // Same-site navigation treated as direct/internal unless UTM present
      if (
        referrerHost === 'stickyandkawaii.eu' ||
        referrerHost === 'jeux.stickyandkawaii.eu' ||
        (typeof window !== 'undefined' && referrerHost === window.location.hostname.toLowerCase().replace(/^www\./, ''))
      ) {
        referrerHost = '';
      }
    } catch (e) {}
  }

  const hay = `${utmSource} ${utmMedium} ${utmCampaign} ${referrerHost}`.trim();

  if (utmMedium.includes('email') || utmMedium.includes('newsletter') || utmSource.includes('newsletter') || utmSource.includes('brevo')) {
    return { source: 'newsletter', utmSource, utmMedium, utmCampaign, referrerHost };
  }
  if (hay.includes('patreon')) {
    return { source: 'patreon', utmSource, utmMedium, utmCampaign, referrerHost };
  }
  if (hay.includes('tiktok')) {
    return { source: 'tiktok', utmSource, utmMedium, utmCampaign, referrerHost };
  }
  if (hay.includes('instagram') || hay.includes('l.instagram.com') || utmSource === 'ig') {
    return { source: 'instagram', utmSource, utmMedium, utmCampaign, referrerHost };
  }
  if (hay.includes('facebook') || hay.includes('fb.') || hay.includes('l.facebook.com') || utmSource === 'fb') {
    return { source: 'facebook', utmSource, utmMedium, utmCampaign, referrerHost };
  }
  if (hay.includes('google.')) {
    return { source: 'google', utmSource, utmMedium, utmCampaign, referrerHost };
  }
  if (hay.includes('google') && (utmMedium.includes('cpc') || utmMedium.includes('ads') || utmMedium.includes('campaign'))) {
    return { source: 'campaign', utmSource, utmMedium, utmCampaign, referrerHost };
  }
  if (hay.includes('google')) {
    return { source: 'google', utmSource, utmMedium, utmCampaign, referrerHost };
  }
  if (hay.includes('bing') || hay.includes('yahoo') || hay.includes('ecosia') || hay.includes('qwant') || hay.includes('duckduckgo')) {
    return { source: 'search_engine', utmSource, utmMedium, utmCampaign, referrerHost };
  }
  if (utmCampaign || utmSource) {
    return { source: 'campaign', utmSource, utmMedium, utmCampaign, referrerHost };
  }
  if (referrerHost) {
    return { source: 'referral', utmSource, utmMedium, utmCampaign, referrerHost };
  }
  if (typeof window !== 'undefined' && !referrerStr && !utmSource) {
    return { source: 'direct', utmSource, utmMedium, utmCampaign, referrerHost };
  }
  return { source: 'unknown', utmSource, utmMedium, utmCampaign, referrerHost };
}

export function detectDeviceOsBrowser(): {
  device: 'mobile' | 'tablet' | 'desktop';
  os: 'ios' | 'android' | 'windows' | 'macos' | 'linux' | 'other';
  browser: 'chrome' | 'safari' | 'firefox' | 'edge' | 'other';
} {
  if (typeof navigator === 'undefined') {
    return { device: 'desktop', os: 'other', browser: 'other' };
  }
  const ua = navigator.userAgent || '';
  const low = ua.toLowerCase();
  let device: 'mobile' | 'tablet' | 'desktop' = 'desktop';
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(low)) {
    device = 'tablet';
  } else if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(low)) {
    device = 'mobile';
  } else if (typeof window !== 'undefined' && window.innerWidth <= 767) {
    device = 'mobile';
  } else if (typeof window !== 'undefined' && window.innerWidth <= 1024 && 'ontouchstart' in window) {
    device = 'tablet';
  }

  let os: 'ios' | 'android' | 'windows' | 'macos' | 'linux' | 'other' = 'other';
  if (/iphone|ipad|ipod/.test(low)) os = 'ios';
  else if (/android/.test(low)) os = 'android';
  else if (/windows/.test(low)) os = 'windows';
  else if (/macintosh|mac os x/.test(low)) os = 'macos';
  else if (/linux/.test(low)) os = 'linux';

  let browser: 'chrome' | 'safari' | 'firefox' | 'edge' | 'other' = 'other';
  if (/edg\//.test(low)) browser = 'edge';
  else if (/firefox\//.test(low)) browser = 'firefox';
  else if (/chrome\/|crios\//.test(low)) browser = 'chrome';
  else if (/safari\//.test(low)) browser = 'safari';

  return { device, os, browser };
}

export interface ShopSessionContext {
  sessionId: string;
  dateKey: string;
  startedAt: number;
  lastActivityAt: number;
  pageViews: number;
  entryPage: string;
  lastPage: string;
  source: ShopTrafficSourceBucket;
  device: string;
  os: string;
  browser: string;
  utmCampaign?: string;
  bounceMarked: boolean;
  engagedMarked: boolean;
  sessionRecorded: boolean;
}

function sanitizeFieldKey(raw: string): string {
  return String(raw || 'unknown')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 64) || 'unknown';
}

class ShopAnalyticsTracker {
  private pendingIncrements: Record<string, number> = {};
  private flushTimer: number | null = null;
  private isFlushing = false;
  private currentAdminEmail = '';
  private localTrackingDisabled = false;

  public setCurrentUserEmail(email: string) {
    this.currentAdminEmail = (email || '').trim().toLowerCase();
  }

  public setLocalTrackingDisabled(disabled: boolean) {
    this.localTrackingDisabled = Boolean(disabled);
    if (this.localTrackingDisabled) {
      this.pendingIncrements = {};
      if (this.flushTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(this.flushTimer);
        this.flushTimer = null;
      }
    }
  }

  public canTrackAnalytics(): boolean {
    if (this.localTrackingDisabled) return false;
    if (typeof window === 'undefined') return false;
    if (isLikelyAutomatedBot()) return false;
    if (this.currentAdminEmail && isAdminEmail(this.currentAdminEmail)) return false;
    const consent = readStoredConsent();
    return consent.decided && consent.analytics === true;
  }

  private getOrCreateSession(entryPath: string): ShopSessionContext | null {
    if (typeof window === 'undefined') return null;
    const today = getParisDateKey();
    try {
      const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ShopSessionContext;
        if (parsed && parsed.sessionId && parsed.dateKey === today) {
          return parsed;
        }
      }
    } catch (e) {}

    const { source, utmCampaign } = classifyTrafficSource(window.location.search, document.referrer);
    const { device, os, browser } = detectDeviceOsBrowser();
    const session: ShopSessionContext = {
      sessionId: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      dateKey: today,
      startedAt: Date.now(),
      lastActivityAt: Date.now(),
      pageViews: 0,
      entryPage: sanitizeFieldKey(entryPath || 'boutique'),
      lastPage: sanitizeFieldKey(entryPath || 'boutique'),
      source,
      device,
      os,
      browser,
      ...(utmCampaign ? { utmCampaign: sanitizeFieldKey(utmCampaign) } : {}),
      bounceMarked: false,
      engagedMarked: false,
      sessionRecorded: false,
    };
    this.saveSession(session);
    return session;
  }

  private saveSession(sess: ShopSessionContext) {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sess));
    } catch (e) {}
  }

  private enqueue(metricKey: string, delta: number = 1) {
    if (!metricKey || !Number.isFinite(delta) || delta === 0) return;
    this.pendingIncrements[metricKey] = (this.pendingIncrements[metricKey] || 0) + delta;
    this.scheduleFlush();
  }

  private scheduleFlush() {
    if (typeof window === 'undefined' || this.flushTimer !== null) return;
    this.flushTimer = window.setTimeout(() => {
      this.flushTimer = null;
      void this.flushNow();
    }, 6000);
  }

  public async flushNow() {
    if (this.isFlushing || Object.keys(this.pendingIncrements).length === 0) return;
    if (!this.canTrackAnalytics()) {
      this.pendingIncrements = {};
      return;
    }

    this.isFlushing = true;
    const batch = { ...this.pendingIncrements };
    this.pendingIncrements = {};

    const todayKey = getParisDateKey();
    const payload: Record<string, any> = {
      date: todayKey,
      updatedAt: Date.now(),
    };

    const setNested = (dottedKey: string, value: number) => {
      const parts = dottedKey.split('.');
      let cur = payload;
      for (let i = 0; i < parts.length - 1; i++) {
        const k = parts[i];
        if (!cur[k] || typeof cur[k] !== 'object') cur[k] = {};
        cur = cur[k];
      }
      cur[parts[parts.length - 1]] = increment(value);
    };

    Object.entries(batch).forEach(([k, val]) => {
      if (val !== 0) setNested(k, val);
    });

    try {
      await setDoc(doc(db, 'shop_analytics_daily', todayKey), sanitizeForFirestore(payload), {
        merge: true,
      });
    } catch (err) {
      // Drop silently if blocked by offline / rules; never disrupt user browsing
    } finally {
      this.isFlushing = false;
    }
  }

  public trackPageView(pageKey: string, categoryKey?: string) {
    if (!this.canTrackAnalytics()) return;
    const cleanPage = sanitizeFieldKey(pageKey || 'boutique');
    const sess = this.getOrCreateSession(cleanPage);
    if (!sess) return;

    const now = Date.now();
    const prevPage = sess.lastPage;
    sess.pageViews += 1;
    sess.lastPage = cleanPage;
    sess.lastActivityAt = now;

    if (!sess.sessionRecorded) {
      sess.sessionRecorded = true;
      this.enqueue('sessions', 1);
      this.enqueue(`sourceCounts.${sess.source}`, 1);
      this.enqueue(`deviceCounts.${sess.device}`, 1);
      this.enqueue(`osCounts.${sess.os}`, 1);
      this.enqueue(`browserCounts.${sess.browser}`, 1);
      this.enqueue(`entryPages.${cleanPage}`, 1);
      if (sess.utmCampaign) {
        this.enqueue(`campaignCounts.${sess.utmCampaign}`, 1);
      }

      // Unique daily visitor check (localStorage per day only, no cross-site ID)
      try {
        const lastSeenDate = window.localStorage.getItem(DAILY_SEEN_KEY);
        if (lastSeenDate !== sess.dateKey) {
          this.enqueue('uniqueVisitors', 1);
          window.localStorage.setItem(DAILY_SEEN_KEY, sess.dateKey);
          if (lastSeenDate) {
            this.enqueue('returningVisitors', 1);
          } else {
            this.enqueue('newVisitors', 1);
          }
        }
      } catch (e) {}
    }

    this.enqueue('pageViews', 1);
    this.enqueue(`pageCounts.${cleanPage}`, 1);
    if (categoryKey) {
      this.enqueue(`categoryViews.${sanitizeFieldKey(categoryKey)}`, 1);
    }

    if (sess.pageViews === 2 && !sess.engagedMarked) {
      sess.engagedMarked = true;
      this.enqueue('engagedSessions', 1);
    }

    if (prevPage && prevPage !== cleanPage) {
      this.enqueue(`pageTransitions.${prevPage}__${cleanPage}`, 1);
    }

    this.saveSession(sess);
  }

  public trackProductView(productId: string, category: string) {
    if (!this.canTrackAnalytics() || !productId) return;
    const pid = sanitizeFieldKey(productId);
    this.enqueue(`productViews.${pid}`, 1);
    if (category) this.enqueue(`categoryViews.${sanitizeFieldKey(category)}`, 1);
  }

  public trackProductClick(productId: string) {
    if (!this.canTrackAnalytics() || !productId) return;
    this.enqueue(`productClicks.${sanitizeFieldKey(productId)}`, 1);
  }

  public trackAddToCart(productId: string) {
    if (!this.canTrackAnalytics() || !productId) return;
    this.enqueue(`productAddToCarts.${sanitizeFieldKey(productId)}`, 1);
    this.enqueue('funnel.cart_added', 1);
    this.markEngagedIfNeeded();
  }

  public trackSearch(queryTerm: string, resultsCount: number) {
    if (!this.canTrackAnalytics()) return;
    const clean = sanitizeFieldKey(queryTerm);
    if (!clean || clean === 'unknown' || queryTerm.trim().length < 2) return;
    this.enqueue(`searchTerms.${clean}`, 1);
    if (resultsCount === 0) {
      this.enqueue(`zeroResultSearchTerms.${clean}`, 1);
    }
  }

  public trackFunnelStage(stage: string) {
    if (!this.canTrackAnalytics() || !stage) return;
    this.enqueue(`funnel.${sanitizeFieldKey(stage)}`, 1);
  }

  public trackSessionExit() {
    if (!this.canTrackAnalytics()) return;
    const sess = this.getOrCreateSession('boutique');
    if (!sess) return;
    const now = Date.now();
    const durationSec = Math.min(3600, Math.max(1, Math.round((now - sess.startedAt) / 1000)));
    this.enqueue('totalDurationSeconds', durationSec);
    if (sess.lastPage) {
      this.enqueue(`exitPages.${sess.lastPage}`, 1);
    }
    if (sess.pageViews <= 1 && durationSec < 10 && !sess.bounceMarked) {
      sess.bounceMarked = true;
      this.enqueue('bounces', 1);
      this.saveSession(sess);
    }
    void this.flushNow();
  }

  private markEngagedIfNeeded() {
    const sess = this.getOrCreateSession('boutique');
    if (!sess || sess.engagedMarked) return;
    sess.engagedMarked = true;
    this.enqueue('engagedSessions', 1);
    this.saveSession(sess);
  }
}

export const shopAnalytics = new ShopAnalyticsTracker();
