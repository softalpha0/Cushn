import type { Metadata } from 'next';
import { CoverDetail } from '@/components/covers/CoverDetail';

export const metadata: Metadata = { title: 'Cover — Cushn' };

export default async function CoverDetailPage({ params }: { params: Promise<{ market: string }> }) {
  const { market } = await params;
  return <CoverDetail market={market} />;
}
