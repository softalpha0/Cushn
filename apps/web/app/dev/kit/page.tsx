import type { Metadata } from 'next';
import { Kit } from './Kit';

// 🧪 TEMPORARY developer page (BUILD.md Feature 4): every base component in every state.
// Not linked from the app, not indexed, removed before submission.
export const metadata: Metadata = {
  title: 'UI kit (dev) — Cushn',
  robots: { index: false, follow: false },
};

export default function DevKitPage() {
  return (
    <main className="mx-auto max-w-page px-4 py-8 pb-32 lg:px-6 xl:max-w-wide">
      <h1 className="font-heading text-h1 font-bold">UI kit</h1>
      <p className="mt-2 text-small text-muted">
        Temporary developer page for Feature 4. Every component from DESIGN Part B/D in every state.
      </p>
      <Kit />
    </main>
  );
}
