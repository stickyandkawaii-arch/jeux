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
import { consumeEarlyBootData } from './utils/fastBootstrapAndPreload';
import { isDynamicImportError, trySingleChunkRecoveryReload } from './utils/lazyWithRetry';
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
    if (isDynamicImportError(error)) {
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

    return (
      <div className="min-h-screen bg-[#FAF6EE] text-[#1E1B18] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-[#E5DDD0] rounded-2xl p-6 sm:p-8 shadow-sm space-y-4 text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-[#C83E4D]">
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
              className="px-5 py-2.5 rounded-xl bg-[#C83E4D] hover:bg-[#AD303E] text-white text-sm font-bold transition-colors cursor-pointer"
            >
              Recharger la page
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="px-5 py-2.5 rounded-xl bg-[#F5EFE6] hover:bg-[#EBE2D5] text-[#1E1B18] text-sm font-semibold border border-[#DDD3C4] transition-colors cursor-pointer"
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
    const mountApp = () => {
      createRoot(rootEl).render(
        <StrictMode>
          <AppErrorBoundary>
            <Suspense fallback={null}>
              <App />
            </Suspense>
            <CookieConsentBanner />
          </AppErrorBoundary>
        </StrictMode>,
      );
    };

    let hasWarmLocalCache = false;
    try {
      const rawHome = localStorage.getItem('mailclub_home_settings');
      const rawShop = localStorage.getItem('sticky_shop_settings');
      const rawProds = localStorage.getItem('sticky_shop_products');
      if (rawHome && rawShop && rawProds) {
        const parsedHome = JSON.parse(rawHome);
        const parsedProds = JSON.parse(rawProds);
        hasWarmLocalCache = Boolean(
          parsedHome &&
            typeof parsedHome === 'object' &&
            Number(parsedHome.updatedAt) > 0 &&
            Array.isArray(parsedProds) &&
            parsedProds.length > 0
        );
      }
    } catch {
      hasWarmLocalCache = false;
    }

    if (hasWarmLocalCache) {
      // Returning visitor: 0 ms synchronous mount, parallel <head> fetches still refresh silently
      consumeEarlyBootData().catch(() => null);
      mountApp();
    } else {
      // Brand-new visitor: parallel <head> fetches started before JS even downloaded;
      // wait at most 750ms for them to finish so Frame 1 already has live theme, blocks & products
      Promise.race([
        consumeEarlyBootData().catch(() => null),
        new Promise<void>((resolve) => window.setTimeout(resolve, 750)),
      ]).finally(mountApp);
    }
  }
}
