'use client';

import { useWallet } from '@solana/wallet-adapter-react';
import { useQuery } from '@tanstack/react-query';
import { fetchCovers } from '@/lib/worker';

/** The connected wallet's covers, refreshed every 5 s so a new buy shows within ~10 s (AC-05). */
export function useCovers() {
  const { publicKey } = useWallet();
  const wallet = publicKey?.toBase58() ?? null;
  const query = useQuery({
    queryKey: ['covers', wallet],
    queryFn: () => fetchCovers(wallet!),
    enabled: wallet !== null,
    refetchInterval: 5_000,
  });
  return { wallet, ...query };
}
