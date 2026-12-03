'use client';

import { useQuery } from '@tanstack/react-query';
import { toBase } from 'core';
import { Copy } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useToast } from '@/components/ui/Toast';
import { explorerTx } from '@/lib/buy';
import { t } from '@/lib/copy';
import { formatPrice, formatTime } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { WorkerError, fetchProof } from '@/lib/worker';

const cluster = process.env.NEXT_PUBLIC_MARKETS_CLUSTER ?? 'devnet';
const explorerAddr = (a: string) =>
  `https://explorer.solana.com/address/${a}${cluster === 'mainnet-beta' ? '' : `?cluster=${cluster}`}`;
const short = (s: string) => `${s.slice(0, 4)}…${s.slice(-4)}`;

/** 8-dp numeric text → "$143.4800 ± $0.0500" (4 dp under $1,000, else 2). */
export function priceText(price: string, conf: string): string {
  const p = Number(price);
  const c = Number(conf);
  return `$${p.toFixed(p >= 1000 ? 2 : 4)} ± $${c.toFixed(c >= 1 ? 2 : 4)}`;
}

/** S-09: the rule, the touch evidence and the on-chain resolution, so anyone can check a result. */
export function ProofView({ market }: { market: string }) {
  const now = useNow(5_000);
  const toast = useToast();
  const q = useQuery({
    queryKey: ['proof', market],
    queryFn: () => fetchProof(market),
    refetchInterval: 10_000,
    retry: (n, e) => !(e instanceof WorkerError && e.status === 404) && n < 2,
  });

  if (q.error instanceof WorkerError && q.error.status === 404)
    return <p className="text-muted">{t('error.proofNotFound')}</p>;
  if (q.isLoading || now === null)
    return <div className="h-64 animate-pulse rounded-md bg-surface" aria-hidden="true" />;
  if (!q.data) return <p className="text-muted">{t('error.generic')}</p>;

  const { market: m, proof, rule } = q.data;
  const dir = t(m.direction === 'down' ? 'cover.below' : 'cover.above');
  const strike = formatPrice(m.asset, toBase(m.strike));
  const endText = formatTime(m.endTs, { now, withUtc: true });

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(t('toast.copied'), 'success');
    } catch {
      /* clipboard blocked: nothing to do */
    }
  };
  const link = (href: string, text: string) => (
    <a href={href} className="text-accent underline">
      {text} ↗
    </a>
  );

  const rows: { label: string; value: ReactNode }[] = [
    {
      label: t('proof.question'),
      value: `${t('cover.title', { asset: m.asset, dir, strike })} · ${endText}`,
    },
    {
      label: t('proof.result'),
      value:
        m.outcome === 'yes'
          ? t('proof.resultYes')
          : m.outcome === 'no'
            ? t('proof.noTouch')
            : q.data.touched
              ? t('proof.awaitingResolution', { time: endText })
              : t('proof.live'),
    },
  ];
  if (proof) {
    rows.push(
      { label: t('proof.touchPrice'), value: priceText(proof.price, proof.conf) },
      { label: t('proof.touchTime'), value: formatTime(proof.publishTime, { now, withUtc: true }) },
      {
        label: t('proof.feed'),
        value:
          rule.feedSource === 'manual-devnet-test' ? (
            t('proof.feedManual')
          ) : rule.feedSource === 'pyth-onchain' ? (
            // Pyth prices live on Solana mainnet, whatever cluster the markets use.
            <a
              href={`https://explorer.solana.com/address/${proof.feedId.replace('pyth-onchain:', '')}`}
              className="text-accent underline"
            >
              {t('proof.feedOnchain', { asset: m.asset })} ·{' '}
              {short(proof.feedId.replace('pyth-onchain:', ''))} ↗
            </a>
          ) : (
            <button
              type="button"
              className="inline-flex min-h-11 items-center gap-1 text-accent"
              onClick={() => void copy(proof.feedId)}
            >
              Pyth {m.asset}/USD · {short(proof.feedId)}
              <Copy aria-hidden="true" className="size-4" />
            </button>
          ),
      },
    );
  }
  if (m.resolveTx)
    rows.push({
      label: t('proof.resolveTx'),
      value: link(explorerTx(m.resolveTx), short(m.resolveTx)),
    });
  rows.push({
    label: t('proof.marketAddress'),
    value: link(explorerAddr(m.pubkey), short(m.pubkey)),
  });
  if (!m.createTx.startsWith('unknown:'))
    rows.push({
      label: t('proof.createTx'),
      value: link(explorerTx(m.createTx), short(m.createTx)),
    });

  return (
    <div className="grid gap-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-heading text-h1 font-bold">{t('proof.title')}</h1>
        <button
          type="button"
          className="h-11 rounded-pill bg-surface-2 px-4 text-small font-semibold"
          onClick={() => void copy(window.location.href)}
        >
          {t('proof.share')}
        </button>
      </div>
      <p className="text-small text-muted">
        {t('proof.rule', {
          asset: m.asset,
          dir,
          strike,
          time: endText,
          age: String(rule.maxAgeSecs),
        })}
      </p>
      <dl className="grid gap-3 rounded-md border border-border bg-surface p-4 text-small">
        {rows.map((r) => (
          <div key={r.label} className="grid gap-1 min-[480px]:grid-cols-[10rem_1fr]">
            <dt className="text-muted">{r.label}</dt>
            <dd className="figure break-words">{r.value}</dd>
          </div>
        ))}
      </dl>
      <Link href="/" className="inline-flex min-h-11 items-center self-start text-accent underline">
        {t('howItWorks.backToApp')}
      </Link>
    </div>
  );
}
