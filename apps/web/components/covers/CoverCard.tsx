import { toBase } from 'core';
import Link from 'next/link';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { t } from '@/lib/copy';
import { formatCountdown, formatPrice, formatTime, formatUsd } from '@/lib/format';
import type { CoverView } from '@/lib/worker';

/** Cover title: "SOL below $66.00" (DESIGN Part E cover.title). */
export function coverTitle(c: CoverView): string {
  return t('cover.title', {
    asset: c.market.asset,
    dir: t(c.market.direction === 'down' ? 'cover.below' : 'cover.above'),
    strike: formatPrice(c.market.asset, toBase(c.market.strike)),
  });
}

/** Tokens are 6-dp; show whole tokens when exact ("100"), else 2 decimals ("99.85"). */
export function formatTokens(raw: bigint): string {
  return raw % 1_000_000n === 0n ? (raw / 1_000_000n).toString() : (Number(raw) / 1e6).toFixed(2);
}

/** S-07 card: title, status, payout, time left. Tapping opens S-08. */
export function CoverCard({ cover: c, now }: { cover: CoverView; now: number }) {
  const tokens = BigInt(c.tokensRaw);
  return (
    <Link
      href={`/covers/${c.market.pubkey}`}
      prefetch={false}
      className="grid gap-2 rounded-md border border-border bg-surface p-4 active:scale-[0.99]"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-heading text-h2 font-semibold">{coverTitle(c)}</h3>
        <StatusBadge status={c.status} />
      </div>
      <p className="figure text-small">
        {t('cover.yourCover', { tokens: formatTokens(tokens), payout: formatUsd(tokens) })}
      </p>
      <p className="figure text-small text-muted">
        {c.status === 'live'
          ? t('cover.endsIn', { countdown: formatCountdown(c.market.endTs - now) })
          : formatTime(c.market.endTs, { now })}
      </p>
    </Link>
  );
}
