'use client';

import { useEffect } from 'react';

/** Registers /sw.js in production builds only (dev reloads would fight a cache). */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* not installable here (e.g. some in-app browsers): the site still works */
    });
  }, []);
  return null;
}
