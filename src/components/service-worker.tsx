'use client';

import { useEffect } from 'react';

/**
 * Registers /sw.js so the installed app opens offline. Production only: in development the worker would serve
 * cached pages over hot reloads, which makes changes look like they didn't apply.
 */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {
      // Without a worker the app still works online; nothing to recover.
    });
  }, []);
  return null;
}
