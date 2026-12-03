'use client';

import { type ReactNode, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '@/components/ui/Toast';

/**
 * App-wide providers: query cache + toasts. The wallet layer is NOT here: app routes get it from
 * (app)/layout and the landing page loads it on demand, which keeps the Solana libraries out of
 * the landing page's first load (Lighthouse mobile ≥ 90, TDD §16).
 */
export function WalletProviders({ children }: { children: ReactNode }) {
  // One query cache per browser tab (TDD §9.2: TanStack Query for server state).
  const [queryClient] = useState(
    () =>
      new QueryClient({ defaultOptions: { queries: { retry: 2, refetchOnWindowFocus: true } } }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}
