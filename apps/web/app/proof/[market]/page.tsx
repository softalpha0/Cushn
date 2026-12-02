import type { Metadata } from 'next';
import { ProofView } from '@/components/proof/ProofView';

export const metadata: Metadata = { title: 'Market proof — Cushn' };

/** S-09 Market proof: public, no wallet needed (F-08). */
export default async function ProofPage({ params }: { params: Promise<{ market: string }> }) {
  const { market } = await params;
  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <ProofView market={market} />
    </main>
  );
}
