import { ShopAnalyticsConsent } from '../types';

export const CONSENT_STORAGE_KEY = 'sticky_shop_consent_v1';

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

// Internal Firestore shop analytics completely disabled (user uses Google Analytics directly)
export const shopAnalytics = {
  setCurrentUserEmail(_email: string) {},
  setLocalTrackingDisabled(_disabled: boolean) {},
  canTrackAnalytics() {
    return false;
  },
  async flushNow() {},
  trackPageView(_pageKey: string, _categoryKey?: string) {},
  trackProductView(_productId: string, _category: string) {},
  trackProductClick(_productId: string) {},
  trackAddToCart(_productId: string) {},
  trackSearch(_queryTerm: string, _resultsCount: number) {},
  trackFunnelStage(_stage: string) {},
  trackSessionExit() {},
};
