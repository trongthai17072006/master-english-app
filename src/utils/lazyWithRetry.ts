import React, { ComponentType, LazyExoticComponent } from 'react';

const CHUNK_RELOAD_GUARD_KEY = 'master_english_chunk_reload_ts';
const RELOAD_COOLDOWN_MS = 15_000;

function isChunkLoadFailure(err: unknown): boolean {
  const msg =
    err instanceof Error
      ? `${err.name} ${err.message}`.toLowerCase()
      : String(err ?? '').toLowerCase();
  return (
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('chunkloaderror') ||
    msg.includes('loading chunk') ||
    msg.includes('error loading dynamically imported module')
  );
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

/**
 * Resilient wrapper around React.lazy() that automatically retries transient
 * dynamic-import failures (e.g. Vite 504 Outdated Optimize Dep or brief network
 * blips) and performs a single guarded page reload if a stale deployment chunk
 * hash is detected.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  retries = 2
): LazyExoticComponent<T> {
  return React.lazy(async () => {
    let lastError: unknown;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await importer();
      } catch (err) {
        lastError = err;
        if (!isChunkLoadFailure(err)) {
          throw err;
        }
        if (attempt < retries) {
          await wait(attempt === 0 ? 250 : 650);
        }
      }
    }

    if (typeof window !== 'undefined' && isChunkLoadFailure(lastError)) {
      try {
        const lastReloadRaw = window.sessionStorage.getItem(CHUNK_RELOAD_GUARD_KEY);
        const lastReload = lastReloadRaw ? Number(lastReloadRaw) : 0;
        if (!lastReload || Date.now() - lastReload > RELOAD_COOLDOWN_MS) {
          window.sessionStorage.setItem(CHUNK_RELOAD_GUARD_KEY, String(Date.now()));
          window.location.reload();
          // Keep Suspense pending while browser reloads so ErrorBoundary never flashes
          return new Promise<{ default: T }>(() => {});
        }
      } catch {
        // Fall through and let ErrorBoundary show recovery UI
      }
    }

    throw lastError;
  });
}
