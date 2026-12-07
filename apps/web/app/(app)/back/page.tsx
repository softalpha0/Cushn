import type { Metadata } from 'next';
import { BackScreen } from '@/components/back/BackScreen';

export const metadata: Metadata = { title: 'Back a market — Cushn' };

/** S-15 Back a market (Feature 27): outside depositors. */
export default function BackPage() {
  return <BackScreen />;
}
