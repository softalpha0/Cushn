import type { Metadata } from 'next';
import { BlinkView } from '@/components/blink/BlinkView';

export const metadata: Metadata = { title: 'Buy cover — Cushn' };

/**
 * S-14 Blink (Feature 22): the shared "Buy cover" link. Public (no wallet needed to see it);
 * Blink clients that read /actions.json show the same Action as a card in the wallet instead.
 */
export default async function BlinkPage({ params }: { params: Promise<{ market: string }> }) {
  const { market } = await params;
  return <BlinkView market={market} />;
}
