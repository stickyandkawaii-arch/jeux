import React from 'react';

const RELOAD_STORAGE_KEY = 'sk_chunk_reload_ts';
const RELOAD_COOLDOWN_MS = 20_000;

export function isDynamicImportError(error: unknown): boolean {
  const msg =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
      ? error
      : String(error || '');
  const lower = msg.toLowerCase();
  return (
    lower.includes('failed to fetch dynamically imported module') ||
    lower.includes('importing a module script failed') ||
    lower.includes('error loading dynamically imported module') ||
    lower.includes('loading chunk') ||
    lower.includes('loading css chunk') ||
    lower.includes('unable to preload css')
  );
}

export function isRecoverableRuntimeMismatchError(error: unknown): boolean {
  if (isDynamicImportError(error)) return true;
  const msg =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
      ? error
      : String(error || '');
  const lower = msg.toLowerCase();
  return (
    lower.includes("reading 'useref'") ||
    lower.includes("reading 'usestate'") ||
    lower.includes("reading 'usecontext'") ||
    lower.includes("reading 'useeffect'") ||
    lower.includes("reading 'usememo'") ||
    lower.includes("reading 'usecallback'") ||
    lower.includes('invalid hook call')
  );
}

export function trySingleChunkRecoveryReload(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = sessionStorage.getItem(RELOAD_STORAGE_KEY);
    const lastTs = raw ? Number(raw) : 0;
    const now = Date.now();
    if (!Number.isFinite(lastTs) || now - lastTs > RELOAD_COOLDOWN_MS) {
      sessionStorage.setItem(RELOAD_STORAGE_KEY, String(now));
      window.location.reload();
      return true;
    }
  } catch {
    // ignore storage failures in restricted frames
  }
  return false;
}

export function lazyWithRetry<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    const retryDelays = [350, 900];
    let lastError: unknown;

    for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
      try {
        return await loader();
      } catch (err) {
        lastError = err;
        if (!isDynamicImportError(err)) {
          throw err;
        }
        if (attempt < retryDelays.length) {
          await new Promise((resolve) => window.setTimeout(resolve, retryDelays[attempt]));
        }
      }
    }

    if (isDynamicImportError(lastError) && trySingleChunkRecoveryReload()) {
      return new Promise<{ default: T }>((_, reject) => {
        // Page is reloading to pick up fresh assets/modules; fallback reject if blocked
        window.setTimeout(() => reject(lastError), 2500);
      });
    }

    throw lastError;
  });
}
