import { toBase } from 'core';
import Link from 'next/link';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { t } from '@/lib/copy';
import { formatCountdown, formatPct, formatPrice, formatTime, formatUsd } from '@/lib/format';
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

/**
 * Live line (Feature 25, F-23): "Now $67.20 · $1.20 (1.8%) to the strike", with an arrow showing
 * which way price must go. Warn colour within 2% of the strike, like the meter's "near" state.
 */
export function LiveDistance({ cover: c, price }: { cover: CoverView; price: bigint | null }) {
  if (price === null) return null;
  const strike = toBase(c.market.strike);
  const down = c.market.direction === 'down';
  const fmt = (v: bigint) => formatPrice(c.market.asset, v);
  const reached = down ? price <= strike : price >= strike;
  const gap = reached ? 0n : down ? price - strike : strike - price;
  const near = gap * 10_000n < price * 200n;
  return (
    <p className={`figure text-small ${near ? 'text-warn' : 'text-text'}`}>
      <span aria-hidden="true">{down ? '↘ ' : '↗ '}</span>
      {reached
        ? t('cover.liveAtStrike', { price: fmt(price) })
        : t('cover.liveNow', {
            price: fmt(price),
            amount: formatUsd(gap),
            pct: formatPct(Number(gap) / Number(price)),
          })}
    </p>
  );
}

/** S-07 card: title, status, payout, live price (Feature 25), time left. Tapping opens S-08. */
export function CoverCard({
  cover: c,
  now,
  price = null,
}: {
  cover: CoverView;
  now: number;
  /** Current price of the cover's asset (shown on live covers only). */
  price?: bigint | null;
}) {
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
      {c.status === 'live' && <LiveDistance cover={c} price={price} />}
      <p className="figure flex items-center gap-2 text-small text-muted">
        {c.status === 'live' && (
          <span aria-hidden="true" className="size-2 animate-pulse rounded-pill bg-safe" />
        )}
        {c.status === 'live'
          ? t('cover.endsIn', { countdown: formatCountdown(c.market.endTs - now) })
          : formatTime(c.market.endTs, { now })}
      </p>
    </Link>
  );
}
