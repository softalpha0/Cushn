import { t } from '@/lib/copy';
import { formatCount, formatUsd } from '@/lib/format';

/**
 * Live stats (C-13) on the landing page.
 * 🧪 Placeholder until Feature 14: shows zeros, which is true today (no covers have been sold yet).
 * Feature 14 replaces these with numbers from the worker's /stats endpoint.
 */
const PLACEHOLDER = { users: 0, covers: 0, paidBase: 0n };

export function StatTiles() {
  const tiles = [
    { label: t('landing.statsUsers'), value: formatCount(PLACEHOLDER.users) },
    { label: t('landing.statsCovers'), value: formatCount(PLACEHOLDER.covers) },
    { label: t('landing.statsPaid'), value: formatUsd(PLACEHOLDER.paidBase) },
  ];
  return (
    <dl className="grid grid-cols-3 gap-2 md:gap-4">
      {tiles.map((tile) => (
        <div key={tile.label} className="rounded-md border border-border bg-surface p-3 md:p-4">
          <dt className="text-label text-muted">{tile.label}</dt>
          <dd className="figure mt-1 text-h2 font-semibold md:text-figure-lg">{tile.value}</dd>
        </div>
      ))}
    </dl>
  );
}
