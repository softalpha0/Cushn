'use client';

import { useQuery } from '@tanstack/react-query';
import { type Side, toBase } from 'core';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { CushionMeter } from '@/components/ui/CushionMeter';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { explorerTx } from '@/lib/buy';
import { t } from '@/lib/copy';
import { formatCountdown, formatPrice, formatTime, formatUsd } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { RedeemButton } from './RedeemButton';
import { ShareBlinkButton } from './ShareBlinkButton';
import { coverTitle, formatTokens } from './CoverCard';
import { useCovers } from './useCovers';

/** S-08 Cover detail: meter, countdown, end time, your cover, cost, buys, how it resolves. */
export function CoverDetail({ market }: { market: string }) {
  const { data, isLoading } = useCovers();
  const now = useNow(1_000);
  const prices = useQuery({
    queryKey: ['prices'],
    queryFn: async () => {
      const r = await fetch('/api/prices');
      if (!r.ok) throw new Error('prices');
      return (await r.json()) as Record<string, string>;
    },
    refetchInterval: 5_000,
  });
  const c = data?.find((x) => x.market.pubkey === market);
  const back = (
    <Link href="/covers" className="inline-flex h-11 items-center gap-2 text-muted">
      <ArrowLeft aria-hidden="true" className="size-5" />
      {t('common.back')}
    </Link>
  );
  if (isLoading || now === null)
    return <div className="h-64 animate-pulse rounded-md bg-surface" aria-hidden="true" />;
  if (!c)
    return (
      <div className="grid gap-4">
        {back}
        <p className="text-muted">{t('error.coverNotFound')}</p>
      </div>
    );

  const asset = c.market.asset;
  const strike = toBase(c.market.strike);
  const side: Side = c.market.direction === 'down' ? 'long' : 'short';
  const price = prices.data?.[asset] ? BigInt(prices.data[asset]) : null;
  const tokens = BigInt(c.tokensRaw);
  const dir = t(c.market.direction === 'down' ? 'cover.below' : 'cover.above');
  const fmtStrike = formatPrice(asset, strike);

  return (
    <div className="mx-auto grid w-full max-w-xl min-w-0 gap-6">
      <div>
        {back}
        <div className="mt-2 flex items-center justify-between gap-3">
          <h1 className="font-heading text-h1 font-bold">{coverTitle(c)}</h1>
          <StatusBadge status={c.status} />
        </div>
      </div>

      <CushionMeter
        asset={asset}
        side={side}
        price={price}
        strike={strike}
        status={c.status === 'live' ? 'live' : c.status === 'touched' ? 'touched' : 'ended'}
      />

      <div>
        {c.status === 'live' && (
          <p className="figure text-figure-lg font-semibold">
            {t('cover.endsIn', { countdown: formatCountdown(c.market.endTs - now) })}
          </p>
        )}
        <p className="figure text-small text-muted">
          {formatTime(c.market.endTs, { now, withUtc: true })}
        </p>
        {c.status === 'touched' && (
          <p className="mt-2 text-warn">
            {t('cover.touched', {
              strike: fmtStrike,
              countdown: formatCountdown(c.market.endTs - now),
            })}
          </p>
        )}
        {c.status === 'resolving' && <p className="mt-2 text-muted">{t('cover.resolving')}</p>}
        {c.status === 'expired' && (
          <p className="mt-2 text-muted">{t('cover.expired', { strike: fmtStrike })}</p>
        )}
      </div>

      <dl className="grid gap-2 rounded-md border border-border bg-surface p-4 text-small">
        <div className="flex justify-between gap-4">
          <dt className="text-muted">{t('cover.yourCoverLabel')}</dt>
          <dd className="figure">
            {t('cover.payoutLine', { tokens: formatTokens(tokens), payout: formatUsd(tokens) })}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">{t('cover.youPaid')}</dt>
          <dd className="figure">
            {t('cover.paidLine', {
              cost: formatUsd(BigInt(c.costRaw)),
              fee: formatUsd(BigInt(c.feeRaw)),
            })}
          </dd>
        </div>
        {c.buys.map((b) => (
          <div key={b.tx} className="flex justify-between gap-4">
            <dt className="text-muted">{t('cover.bought')}</dt>
            <dd className="figure">
              {formatTime(b.at, { now })} ·{' '}
              <a
                href={explorerTx(b.tx)}
                target="_blank"
                rel="noreferrer"
                className="text-accent underline"
              >
                {b.tx.slice(0, 4)}…{b.tx.slice(-2)} ↗
              </a>
            </dd>
          </div>
        ))}
      </dl>

      <section className="grid gap-1">
        <h2 className="font-heading text-h2 font-bold">{t('cover.howResolvesTitle')}</h2>
        <p className="text-small text-muted">
          {t('cover.howResolves', { asset, dir, strike: fmtStrike })}
        </p>
      </section>

      {c.status === 'ready' && <RedeemButton market={c.market.pubkey} amountRaw={tokens} />}
      {c.status === 'redeemed' && (
        <p className="text-safe">{t('cover.redeemed', { amount: formatUsd(tokens) })}</p>
      )}

      {c.status === 'live' && <ShareBlinkButton market={c.market.pubkey} />}

      <Link
        href={`/proof/${c.market.pubkey}`}
        prefetch={false}
        className="inline-flex h-12 items-center justify-center rounded-pill bg-surface-2 px-6 font-semibold"
      >
        {t('tx.viewProof')}
      </Link>
    </div>
  );
}
