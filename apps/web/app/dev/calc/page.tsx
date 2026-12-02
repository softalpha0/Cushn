import type { Metadata } from 'next';
import { Calculator } from './Calculator';

// 🧪 TEMPORARY developer page (BUILD.md Feature 3): try the `core` maths by hand.
// Not linked from the app, not indexed, and removed before submission.
export const metadata: Metadata = {
  title: 'Core calculator (dev) — Cushn',
  robots: { index: false, follow: false },
};

export default function DevCalcPage() {
  return (
    <main className="mx-auto max-w-page px-4 py-8 lg:px-6">
      <h1 className="font-heading text-h1 font-bold">Core calculator</h1>
      <p className="mt-2 text-small text-muted">
        Temporary developer page for Feature 3. Uses <code>packages/core</code>. Liquidation price
        is an estimate (ignores maintenance margin and fees).
      </p>
      <Calculator />
    </main>
  );
}
