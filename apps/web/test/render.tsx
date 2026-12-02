import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { vi } from 'vitest';
import { WalletProviders } from '@/components/wallet/WalletProviders';

/** Router stand-in so components using next/navigation can render outside the Next.js app. */
export const router = {
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  back: vi.fn(),
  prefetch: vi.fn(),
};
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/',
}));

/** Render inside the real wallet + toast providers (no wallets are installed in jsdom). */
export function renderWithWallet(ui: ReactElement) {
  return render(<WalletProviders>{ui}</WalletProviders>);
}
