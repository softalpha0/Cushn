import type { Metadata } from 'next';
import { WalletButton } from '@/components/wallet/WalletButton';
import { WalletLayer } from '@/components/wallet/WalletLayer';
import { KeeperTester } from './KeeperTester';

// 🧪 TEMPORARY developer page (BUILD.md Feature 8): request a market from the worker's keeper.
// Not linked from the app, not indexed, and removed before submission.
export const metadata: Metadata = {
  title: 'Keeper test (dev) — Cushn',
  robots: { index: false, follow: false },
};

export default function DevKeeperPage() {
  return (
    <WalletLayer>
      <main className="mx-auto max-w-page px-4 py-8 lg:px-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-heading text-h1 font-bold">Keeper test</h1>
          <WalletButton />
        </div>
        <p className="mt-2 text-small text-muted">
          Temporary developer page for Feature 8. Signs a message with your wallet and asks the
          worker to get-or-create a devnet market. Signing a message costs nothing.
        </p>
        <KeeperTester />
      </main>
    </WalletLayer>
  );
}
