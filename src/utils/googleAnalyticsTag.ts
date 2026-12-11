import { ShopGoogleAnalyticsSettings } from '../types';
import { isAdminEmail } from './categoriesAndUrls';
import { isLikelyAutomatedBot, readStoredConsent } from './shopAnalytics';

const GA_SCRIPT_ATTR = 'data-sk-ga4-script';
const COOKIE_BANNER_STORAGE_KEY = 'sk_cookie_consent_v1';

let loadedMeasurementId = '';
let lastTrackedSignature = '';

export function normalizeGaMeasurementId(raw?: string): string {
  return String(raw || '').trim().toUpperCase();
}

export function isValidGaMeasurementId(raw?: string): boolean {
  const id = normalizeGaMeasurementId(raw);
  return /^G-[A-Z0-9]{4,20}$/.test(id);
}

export function hasAnalyticsCookieConsent(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const rawCookiePrefs = window.localStorage.getItem(COOKIE_BANNER_STORAGE_KEY);
    if (rawCookiePrefs) {
      const parsed = JSON.parse(rawCookiePrefs);
      if (parsed && typeof parsed === 'object' && parsed.analytics === true) {
        return true;
      }
    }
  } catch {
    // ignore storage read error
  }
  const shopConsent = readStoredConsent();
  return Boolean(shopConsent.decided && shopConsent.analytics);
}

function ensureGtagQueue() {
  const w = window as any;
  w.dataLayer = w.dataLayer || [];
  if (typeof w.gtag !== 'function') {
    w.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer.push(arguments);
    };
  }
}

const STATIC_GA4_FALLBACK_ID = 'G-2JGSBP1L2X';

function hasStaticGoogleTag(): boolean {
  if (typeof document === 'undefined') return false;
  return Boolean(
    document.querySelector('script[src*="googletagmanager.com/gtag/js"]') ||
      document.querySelector('script[src*="googletagmanager.com/gtm.js"]')
  );
}

export function canRunGoogleAnalytics(
  gaSettings?: ShopGoogleAnalyticsSettings,
  currentUserEmail?: string
): boolean {
  if (typeof window === 'undefined') return false;
  if (!isValidGaMeasurementId(gaSettings?.measurementId) && !hasStaticGoogleTag()) return false;
  if (isLikelyAutomatedBot()) return false;
  if (currentUserEmail && isAdminEmail(currentUserEmail)) return false;
  return hasAnalyticsCookieConsent();
}

export function syncGoogleAnalyticsTag(
  gaSettings?: ShopGoogleAnalyticsSettings,
  currentUserEmail?: string
): boolean {
  if (typeof window === 'undefined') return false;
  const configuredId = normalizeGaMeasurementId(gaSettings?.measurementId);
  const measurementId = isValidGaMeasurementId(configuredId)
    ? configuredId
    : hasStaticGoogleTag()
    ? STATIC_GA4_FALLBACK_ID
    : '';
  const hasValidGa4 = isValidGaMeasurementId(measurementId);
  const w = window as any;

  if (!hasValidGa4) {
    return false;
  }

  const consented = canRunGoogleAnalytics(gaSettings, currentUserEmail);

  if (typeof w.gtag === 'function') {
    w.gtag('consent', 'update', {
      analytics_storage: consented ? 'granted' : 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
  }

  if (!consented) {
    return false;
  }

  ensureGtagQueue();

  const alreadyHasScript = Boolean(
    document.querySelector(`script[${GA_SCRIPT_ATTR}="${measurementId}"]`) ||
      document.querySelector(`script[src*="googletagmanager.com/gtag/js?id=${measurementId}"]`)
  );
  if (!alreadyHasScript) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    script.setAttribute(GA_SCRIPT_ATTR, measurementId);
    document.head.appendChild(script);
  }

  if (loadedMeasurementId !== measurementId) {
    w.gtag('js', new Date());
    w.gtag('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
    w.gtag('config', measurementId, {
      anonymize_ip: true,
      send_page_view: false,
    });
    loadedMeasurementId = measurementId;
    lastTrackedSignature = '';
  }

  return true;
}

export function trackGaPageView(
  pagePath: string,
  pageTitle: string,
  gaSettings?: ShopGoogleAnalyticsSettings,
  currentUserEmail?: string
): void {
  if (!syncGoogleAnalyticsTag(gaSettings, currentUserEmail)) return;
  const configuredId = normalizeGaMeasurementId(gaSettings?.measurementId);
  const measurementId = isValidGaMeasurementId(configuredId)
    ? configuredId
    : STATIC_GA4_FALLBACK_ID;

  const signature = `${measurementId}|${pagePath}|${pageTitle}`;
  if (signature === lastTrackedSignature) return;
  lastTrackedSignature = signature;

  const w = window as any;
  if (typeof w.gtag === 'function') {
    w.gtag('event', 'page_view', {
      send_to: measurementId,
      page_path: pagePath,
      page_title: pageTitle,
      page_location: window.location.href,
    });
  }
}

export function subscribeGaConsentChanges(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => callback();
  window.addEventListener('sk-cookie-consent-updated', handler);
  window.addEventListener('sticky-consent-changed', handler);
  return () => {
    window.removeEventListener('sk-cookie-consent-updated', handler);
    window.removeEventListener('sticky-consent-changed', handler);
  };
}
