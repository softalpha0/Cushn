import { t, type CopyKey } from '@/lib/copy';

/** S-13 risk + FAQ content (DESIGN Part E §8). Shared by the review sheet and /how-it-works. */
const ITEMS = [1, 2, 3, 4, 5, 6] as const;

export function RisksList({ headingLevel = 'h3' }: { headingLevel?: 'h2' | 'h3' }) {
  const H = headingLevel;
  return (
    <dl className="grid gap-4">
      {ITEMS.map((i) => (
        <div key={i}>
          <dt>
            <H className="font-heading text-body font-semibold">{t(`faq.q${i}` as CopyKey)}</H>
          </dt>
          <dd className="mt-1 text-small text-muted">{t(`faq.a${i}` as CopyKey)}</dd>
        </div>
      ))}
    </dl>
  );
}
