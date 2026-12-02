import type { Metadata } from 'next';
import { StatsScreen } from '@/components/stats/StatsScreen';

export const metadata: Metadata = { title: 'Stats — Cushn' };

/** S-10 Stats: public (no wallet needed). */
export default function StatsPage() {
  return <StatsScreen />;
}
