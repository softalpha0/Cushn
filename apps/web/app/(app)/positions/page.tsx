import type { Metadata } from 'next';
import { PositionsScreen } from '@/components/positions/PositionsScreen';

export const metadata: Metadata = { title: 'Positions — Cushn' };

/** S-03 Positions: Phoenix (isolated) and Jupiter positions for the connected wallet. */
export default function PositionsPage() {
  return <PositionsScreen />;
}
