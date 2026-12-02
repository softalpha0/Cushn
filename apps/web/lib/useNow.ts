'use client';

import { useEffect, useState } from 'react';

/**
 * Current time in unix seconds, read in the browser after mount (null during server render and
 * the first paint), so server and browser HTML always match (no hydration errors; BUILD Part C §6).
 * Refreshes every `intervalMs`.
 */
export function useNow(intervalMs = 30_000): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Math.floor(Date.now() / 1000));
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, intervalMs);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [intervalMs]);
  return now;
}
