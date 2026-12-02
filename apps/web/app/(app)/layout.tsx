import { AppShell } from '@/components/wallet/AppShell';

/** Wallet-only routes (/positions, /covers, /settings…): app header, devnet note, tab bar. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
