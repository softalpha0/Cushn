'use client';

import { useQuery } from '@tanstack/react-query';

/** Current asset prices (6-dp base units as strings) from /api/prices, every 5 s. Shared cache. */
export function usePrices() {
  return useQuery({
    queryKey: ['prices'],
    queryFn: async () => {
      const r = await fetch('/api/prices');
      if (!r.ok) throw new Error('prices');
      return (await r.json()) as Record<string, string>;
    },
    refetchInterval: 5_000,
  });
}

/** One asset's price as a bigint, or null while unknown. */
export const priceOf = (data: Record<string, string> | undefined, asset: string) =>
  data?.[asset] ? BigInt(data[asset]) : null;
