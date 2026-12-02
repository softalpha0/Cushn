import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CoverBuilder } from '@/components/cover/CoverBuilder';

export const metadata: Metadata = { title: 'Cover builder — Cushn' };

export default function CoverNewPage() {
  return (
    <Suspense>
      <CoverBuilder />
    </Suspense>
  );
}
