import type { Metadata } from 'next';
import { CoversScreen } from '@/components/covers/CoversScreen';

export const metadata: Metadata = { title: 'My covers — Cushn' };

export default function CoversPage() {
  return <CoversScreen />;
}
