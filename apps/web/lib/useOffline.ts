'use client';

import { useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { fetchConfig } from './worker';

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

/** The browser's own online flag (true on the server, so nothing flashes before hydration). */
export function useBrowserOnline(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
}

/**
 * E-10 / C-12 offline: the device is offline, or Cushn's API can't be reached (a connection
 * that "works" but reaches nothing, like a dropped hotspot). Shares the ['worker-config'] query
 * with the app shell, so this adds no extra requests.
 */
export function useOffline(): boolean {
  const online = useBrowserOnline();
  const config = useQuery({
    queryKey: ['worker-config'],
    queryFn: fetchConfig,
    refetchInterval: 30_000,
  });
  return !online || (config.isError && config.failureCount > 0);
}
