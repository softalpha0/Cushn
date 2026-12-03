import type { Metadata } from 'next';
import { SettingsScreen } from '@/components/settings/SettingsScreen';

export const metadata: Metadata = { title: 'Settings — Cushn' };

/** S-12 Alerts & settings (wallet-only; the More tab). */
export default function SettingsPage() {
  return <SettingsScreen />;
}
