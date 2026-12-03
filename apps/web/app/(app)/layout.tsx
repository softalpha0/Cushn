import { AppShell } from '@/components/wallet/AppShell';
import { WalletLayer } from '@/components/wallet/WalletLayer';

/** Wallet-only routes (/positions, /covers, /settings…): wallet layer, app header, devnet note, tab bar. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <WalletLayer>
      <AppShell>{children}</AppShell>
    </WalletLayer>
  );
}
