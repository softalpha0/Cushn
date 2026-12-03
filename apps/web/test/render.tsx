import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { vi } from 'vitest';
import { WalletLayer } from '@/components/wallet/WalletLayer';
import { WalletProviders } from '@/components/wallet/WalletProviders';

/** Router stand-in so components using next/navigation can render outside the Next.js app. */
export const router = {
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  back: vi.fn(),
  prefetch: vi.fn(),
};
/** Query string seen by useSearchParams (tests set it before rendering). */
export const search = { value: '' };
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(search.value),
}));

/** Render inside the app-wide providers only (pages that bring their own wallet layer, like S-01). */
export function renderWithProviders(ui: ReactElement) {
  return render(<WalletProviders>{ui}</WalletProviders>);
}

/** Render inside the real wallet + toast providers (no wallets are installed in jsdom). */
export function renderWithWallet(ui: ReactElement) {
  return render(
    <WalletProviders>
      <WalletLayer>{ui}</WalletLayer>
    </WalletProviders>,
  );
}
