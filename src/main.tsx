import React, { ErrorInfo, ReactNode, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import App from './App.tsx';
import { CookieConsentBanner } from './components/CookieConsentBanner';
import { MailClubDeadlinePopup } from './components/MailClubDeadlinePopup';
import { consumeEarlyBootData } from './utils/fastBootstrapAndPreload';
import { isRecoverableRuntimeMismatchError, trySingleChunkRecoveryReload } from './utils/lazyWithRetry';
import './index.css';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  declare props: Readonly<ErrorBoundaryProps>;
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  constructor(props: ErrorBoundaryProps) {
    super(props);
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
        ? error
        : 'Erreur inattendue lors du chargement de la page.';
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[AppErrorBoundary]', error, info.componentStack);
    if (isRecoverableRuntimeMismatchError(error)) {
      trySingleChunkRecoveryReload();
    }
  }

  handleReload = () => {
    try {
      sessionStorage.removeItem('sk_preload_retry');
      sessionStorage.removeItem('sk_chunk_reload_ts');
    } catch {}
    window.location.reload();
  };

  handleGoHome = () => {
    try {
      sessionStorage.removeItem('sk_preload_retry');
    } catch {}
    window.location.href = '/';
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const activeTheme =
      typeof document !== 'undefined' ? document.documentElement.dataset.skTheme : undefined;
    const isHiver = activeTheme === 'hiver';
    const isClassique = activeTheme === 'classique';
    const pageBg = isHiver ? 'bg-[#EDF5FA]' : isClassique ? 'bg-[#F6F2FB]' : 'bg-[#FAF6EE]';
    const borderCol = isHiver ? 'border-[#BDD5E6]' : isClassique ? 'border-[#D8C5ED]' : 'border-[#E5DDD0]';
    const brandCol = isHiver ? 'text-[#2B5B7A]' : isClassique ? 'text-[#5D3B82]' : 'text-[#C83E4D]';
    const btnPrimary = isHiver
      ? 'bg-[#2B5B7A] hover:bg-[#1F4A66]'
      : isClassique
      ? 'bg-[#5D3B82] hover:bg-[#492C68]'
      : 'bg-[#C83E4D] hover:bg-[#AD303E]';
    const btnSec = isHiver
      ? 'bg-[#E6F1F9] hover:bg-[#DCEAF5] border-[#BDD5E6]'
      : isClassique
      ? 'bg-[#EFE7F8] hover:bg-[#E5D9F3] border-[#D8C5ED]'
      : 'bg-[#F5EFE6] hover:bg-[#EBE2D5] border-[#DDD3C4]';

    return (
      <div className={`min-h-screen ${pageBg} text-[#1E1B18] flex items-center justify-center p-6`}>
        <div className={`max-w-lg w-full bg-white border ${borderCol} rounded-2xl p-6 sm:p-8 shadow-sm space-y-4 text-center`}>
          <p className={`text-xs font-bold uppercase tracking-widest ${brandCol}`}>
            Sticky &amp; Kawaii
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#1E1B18]">
            Une erreur d’affichage est survenue
          </h1>
          <p className="text-sm text-[#5C534A] leading-relaxed">
            La page n’a pas pu s’afficher correctement. Recharge la page pour récupérer la version la plus récente.
          </p>
          {this.state.errorMessage && (
            <p className="text-xs font-mono text-[#7A353D] bg-[#FFF5F5] border border-[#F3D2D5] rounded-xl px-3.5 py-2.5 text-left break-words">
              {this.state.errorMessage}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={this.handleReload}
              className={`px-5 py-2.5 rounded-xl ${btnPrimary} text-white text-sm font-bold transition-colors cursor-pointer`}
            >
              Recharger la page
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className={`px-5 py-2.5 rounded-xl ${btnSec} text-[#1E1B18] text-sm font-semibold border transition-colors cursor-pointer`}
            >
              Retour à l’accueil
            </button>
          </div>
        </div>
      </div>
    );
  }
}

// Active Cache Purge, Service Worker Unregistration & Stale Chunk Recovery
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', () => {
    try {
      if (!sessionStorage.getItem('sk_preload_retry')) {
        sessionStorage.setItem('sk_preload_retry', '1');
        window.location.reload();
      }
    } catch {}
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(registrations => {
      if (registrations.length > 0) {
        for (const registration of registrations) {
          registration.unregister();
        }
        if ('caches' in window) {
          caches.keys().then(names => {
            for (const name of names) {
              caches.delete(name);
            }
          }).catch(() => {});
        }
      }
    }).catch(() => {});
  }
}

// Never render the full application inside an OAuth handler path
if (typeof window !== 'undefined' && window.location.pathname.startsWith('/__/auth')) {
  document.body.innerHTML = `
    <div style="font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; text-align: center; color: #4b5563; background: #fff;">
      <p style="font-size: 14px; font-weight: 600;">Authentification en cours...</p>
    </div>
  `;
} else {
  const rootEl = document.getElementById('root');
  if (rootEl) {
    const earlyTheme = document.documentElement.dataset.skTheme;
    const isHiverBoot = earlyTheme === 'hiver';
    const isClassiqueBoot = earlyTheme === 'classique';
    const bootBgClass = isHiverBoot
      ? 'bg-[#EDF5FA]'
      : isClassiqueBoot
      ? 'bg-[#F6F2FB]'
      : earlyTheme === 'noel'
      ? 'bg-[#FAF6EE]'
      : 'bg-white';
    const bootRingClass = isHiverBoot
      ? 'border-[#C4D9E8] border-t-[#2B5B7A]'
      : isClassiqueBoot
      ? 'border-[#D8C8EC] border-t-[#5D3B82]'
      : 'border-slate-200 border-t-slate-600';

    const bootFallbackNode = (
      <div className={`min-h-screen ${bootBgClass} flex items-center justify-center p-6`}>
        <div className="flex flex-col items-center gap-3 text-center">
          <div className={`w-9 h-9 rounded-full border-3 ${bootRingClass} animate-spin`} />
          <p className="text-xs font-semibold text-slate-600 tracking-wide">
            Chargement de Sticky &amp; Kawaii...
          </p>
        </div>
      </div>
    );

    const renderBootErrorFallback = (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err || 'Erreur de chargement');
      const curTheme = document.documentElement.dataset.skTheme;
      const bgHex = curTheme === 'hiver' ? '#EDF5FA' : curTheme === 'classique' ? '#F6F2FB' : '#FAF6EE';
      const accentHex = curTheme === 'hiver' ? '#2B5B7A' : curTheme === 'classique' ? '#5D3B82' : '#C83E4D';
      const borderHex = curTheme === 'hiver' ? '#BDD5E6' : curTheme === 'classique' ? '#D8C5ED' : '#E5DDD0';
      rootEl.innerHTML = `
        <div style="min-height:100vh;background:${bgHex};color:#1E1B18;display:flex;align-items:center;justify-content:center;padding:24px;font-family:system-ui,sans-serif;">
          <div style="max-width:460px;width:100%;background:#fff;border:1px solid ${borderHex};border-radius:18px;padding:24px;text-align:center;">
            <p style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:${accentHex};margin:0 0 8px;">Sticky &amp; Kawaii</p>
            <h1 style="font-size:20px;font-weight:700;margin:0 0 8px;">Impossible d’afficher la page</h1>
            <p style="font-size:13px;color:#5C534A;margin:0 0 14px;line-height:1.5;">Recharge la page pour relancer l’application.</p>
            <p style="font-size:11px;font-family:monospace;color:#7A353D;background:#FFF5F5;border:1px solid #F3D2D5;border-radius:10px;padding:10px;text-align:left;word-break:break-word;margin:0 0 16px;">${msg.replace(/[<>&]/g, '')}</p>
            <button onclick="window.location.reload()" style="padding:10px 18px;border-radius:12px;border:none;background:${accentHex};color:#fff;font-weight:700;font-size:13px;cursor:pointer;">Recharger la page</button>
          </div>
        </div>
      `;
    };

    const mountApp = () => {
      try {
        createRoot(rootEl).render(
          <StrictMode>
            <AppErrorBoundary>
              <Suspense fallback={bootFallbackNode}>
                <App />
              </Suspense>
              <CookieConsentBanner />
              <MailClubDeadlinePopup />
            </AppErrorBoundary>
          </StrictMode>,
        );
      } catch (err) {
        console.error('[mountApp]', err);
        renderBootErrorFallback(err);
      }
    };

    let hasMatchingWarmTheme = false;
    try {
      const savedTheme = localStorage.getItem('sk_site_theme');
      const rawShop = localStorage.getItem('sticky_shop_settings');
      const parsedShop = rawShop ? JSON.parse(rawShop) : null;
      const rawHome = localStorage.getItem('mailclub_home_settings');
      const parsedHome = rawHome ? JSON.parse(rawHome) : null;
      const rawProds = localStorage.getItem('sticky_shop_products');
      const parsedProds = rawProds ? JSON.parse(rawProds) : null;
      if (
        savedTheme &&
        parsedShop?.siteTheme === savedTheme &&
        parsedHome &&
        Number(parsedHome.updatedAt) > 0 &&
        Array.isArray(parsedProds) &&
        parsedProds.length > 0
      ) {
        hasMatchingWarmTheme = true;
      }
    } catch {
      hasMatchingWarmTheme = false;
    }

    // Mount immediately when warm cache is present; on cold load wait at most 250ms
    // so the site paints right away instead of blocking behind remote fetches.
    if (hasMatchingWarmTheme) {
      void consumeEarlyBootData().catch(() => null);
      mountApp();
    } else {
      Promise.race([
        consumeEarlyBootData().catch(() => null),
        new Promise<void>((resolve) => window.setTimeout(resolve, 250)),
      ]).finally(mountApp);
    }
  }
}
