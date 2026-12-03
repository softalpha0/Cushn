import { redirect } from 'next/navigation';

/**
 * A shared Blink link (`/blink/<market>`, Feature 22). Wallets and Blink clients read
 * /actions.json and show the "Buy cover" card instead; a plain browser lands on the market's
 * public proof page.
 */
export default async function BlinkPage({ params }: { params: Promise<{ market: string }> }) {
  const { market } = await params;
  redirect(`/proof/${encodeURIComponent(market)}`);
}
