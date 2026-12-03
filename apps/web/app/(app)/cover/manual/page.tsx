import type { Metadata } from 'next';
import { ManualCover } from '@/components/cover/ManualCover';

export const metadata: Metadata = { title: 'Cover manually — Cushn' };

export default function CoverManualPage() {
  return <ManualCover />;
}
