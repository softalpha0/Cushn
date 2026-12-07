'use client';

import { useWallet } from '@solana/wallet-adapter-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toBase } from 'core';
import { useEffect, useState } from 'react';
import { TxStatus } from '@/components/cover/TxStatus';
import { Button } from '@/components/ui/Button';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { useConnectSheet } from '@/components/wallet/walletContext';
import { type TxState, checkSignature, nowMs, signAndSend } from '@/lib/buy';
import { type CopyKey, t } from '@/lib/copy';
import { formatCountdown, formatPrice, formatTime, formatUsd } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { useOffline } from '@/lib/useOffline';
import { fetchStats } from '@/lib/worker';

/**
 * S-15 Back a market (Feature 27, F-25): outside depositors add USDC to a Cushn market's pool and
 * collect their share after it settles. The depositor signs every step; pm-AMM keeps their own LP
 * position on chain, so Cushn never holds the money.
 */

const AMOUNTS = [25, 50, 100] as const;
const HOW: CopyKey[] = ['back.how1', 'back.how2', 'back.how3', 'back.how4'];

interface Backed {
  pubkey: string;
  asset: string;
  direction: 'down' | 'up';
  strike: string;
  endTs: number;
  depositedRaw: string;
  state: 'open' | 'settling' | 'claimable' | 'done';
  claimRaw?: string;
}

const title = (asset: string, direction: string, strike: string) =>
  t('back.marketTitle', {
    asset,
    move: t(direction === 'down' ? 'builder.moveDown' : 'builder.moveUp'),
    strike: formatPrice(asset as 'SOL', toBase(strike)),
  });

function errorText(code: string): string {
  switch (code) {
    case 'NOT_ENOUGH_USDC':
      return t('back.noUsdc');
    case 'NOT_ENOUGH_SOL':
      return t('error.E-04');
    case 'MARKET_TOUCHED':
    case 'MARKET_CLOSED':
      return t('back.closed');
    case 'BUYING_PAUSED':
      return t('banner.buyingPaused');
    case 'NOTHING_TO_CLAIM':
      return t('back.stateDone');
    default:
      return t('error.generic');
  }
}

export function BackScreen() {
  const { publicKey, signTransaction, connected } = useWallet();
  const openConnect = useConnectSheet();
  const queryClient = useQueryClient();
  const offline = useOffline();
  const now = useNow(1_000);
  const wallet = publicKey?.toBase58() ?? null;

  const stats = useQuery({ queryKey: ['stats'], queryFn: fetchStats, refetchInterval: 30_000 });
  const mine = useQuery({
    queryKey: ['backed', wallet],
    enabled: Boolean(wallet),
    refetchInterval: 30_000,
    queryFn: async () => {
      const r = await fetch(`/api/backed?wallet=${wallet}`);
      if (!r.ok) throw new Error('backed');
      return (await r.json()) as Backed[];
    },
  });

  const [amount, setAmount] = useState<(typeof AMOUNTS)[number]>(50);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ market: string; text: string } | null>(null);
  const [tx, setTx] = useState<{
    state: TxState;
    signature: string;
    sentAt: number;
    success: string;
  } | null>(null);

  const pendingSig = tx?.state === 'pending' ? tx.signature : null;
  useEffect(() => {
    if (!pendingSig || !tx) return;
    const sentAt = tx.sentAt;
    const id = setInterval(async () => {
      try {
        const st = await checkSignature(pendingSig);
        if (st !== 'pending') {
          setTx((cur) => (cur ? { ...cur, state: st } : cur));
          void queryClient.invalidateQueries({ queryKey: ['backed'] });
        } else if (nowMs() - sentAt > 60_000) {
          setTx((cur) => (cur ? { ...cur, state: 'timeout' } : cur));
        }
      } catch {
        /* try again next tick */
      }
    }, 2_000);
    return () => clearInterval(id);
  }, [pendingSig, tx, queryClient]);

  async function run(market: string, path: string, body: object, success: (raw: string) => string) {
    if (!wallet || !signTransaction || busy) return;
    setBusy(market);
    setError(null);
    try {
      const res = await fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ market, wallet, ...body }),
      });
      const b = (await res.json()) as {
        tx?: string;
        amountRaw?: string;
        claimRaw?: string;
        error?: { code: string };
      };
      if (!res.ok || !b.tx) {
        setError({ market, text: errorText(b.error?.code ?? '') });
        return;
      }
      const signature = await signAndSend(b.tx, signTransaction);
      setTx({
        state: 'pending',
        signature,
        sentAt: nowMs(),
        success: success(b.amountRaw ?? b.claimRaw ?? '0'),
      });
    } catch (e) {
      const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e);
      setError({
        market,
        text: /reject|cancel|denied|declined/i.test(msg) ? t('error.E-01') : t('error.E-07'),
      });
    } finally {
      setBusy(null);
    }
  }

  const live = stats.data?.live ?? [];
  const disabledReason = offline ? t('offline.disabled') : undefined;

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="font-heading text-h1 font-bold">{t('back.title')}</h1>
        <p className="mt-2 text-body text-muted">{t('back.intro')}</p>
      </div>

      <section
        aria-labelledby="back-how"
        className="rounded-md border border-border bg-surface p-4"
      >
        <h2 id="back-how" className="font-heading text-h2 font-semibold">
          {t('back.howTitle')}
        </h2>
        <ol className="mt-3 grid gap-2">
          {HOW.map((key, i) => (
            <li key={key} className="flex gap-3">
              <span aria-hidden="true" className="figure text-accent">
                {i + 1}
              </span>
              <span>{t(key)}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-small text-warn">{t('back.risk')}</p>
      </section>

      <section aria-labelledby="back-open" className="grid gap-3">
        <h2 id="back-open" className="font-heading text-h2 font-semibold">
          {t('back.openTitle')}
        </h2>
        <div>
          <p aria-hidden="true" className="mb-2 text-label text-muted">
            {t('back.amountLabel')}
          </p>
          <ChipGroup
            label={t('back.amountLabel')}
            options={AMOUNTS.map((a) => ({ value: a, label: `$${a}` }))}
            value={amount}
            onChange={setAmount}
          />
        </div>
        {stats.data && live.length === 0 && (
          <p className="text-small text-muted">{t('back.openEmpty')}</p>
        )}
        <ul className="grid gap-2 md:grid-cols-2 md:gap-4">
          {live.map((m) => (
            <li
              key={m.pubkey}
              className="grid gap-2 rounded-md border border-border bg-surface p-4"
            >
              <h3 className="font-heading text-body font-semibold">
                {title(m.asset, m.direction, m.strike)}
              </h3>
              {now !== null && (
                <p className="figure text-small text-muted">
                  {t('back.sold', {
                    payout: formatUsd(BigInt(m.tokensRaw)),
                    countdown: formatCountdown(m.endTs - now),
                  })}
                </p>
              )}
              {connected ? (
                <Button
                  fullWidth
                  loading={busy === m.pubkey}
                  disabledReason={disabledReason}
                  onClick={() =>
                    void run(m.pubkey, '/api/deposit-tx', { usdc: amount }, (raw) =>
                      t('back.success', { amount: formatUsd(BigInt(raw)) }),
                    )
                  }
                >
                  {t('back.cta', { amount: `$${amount}` })}
                </Button>
              ) : (
                <Button fullWidth variant="secondary" onClick={openConnect}>
                  {t('back.connect')}
                </Button>
              )}
              {error?.market === m.pubkey && (
                <p role="alert" className="text-small text-warn">
                  {error.text}
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>

      {connected && (
        <section aria-labelledby="back-mine" className="grid gap-3">
          <h2 id="back-mine" className="font-heading text-h2 font-semibold">
            {t('back.mineTitle')}
          </h2>
          {mine.isError && <p className="text-small text-muted">{t('back.mineError')}</p>}
          {mine.data && mine.data.length === 0 && (
            <p className="text-small text-muted">{t('back.mineEmpty')}</p>
          )}
          <ul className="grid gap-2 md:grid-cols-2 md:gap-4">
            {(mine.data ?? []).map((b) => (
              <li
                key={b.pubkey}
                className="grid gap-2 rounded-md border border-border bg-surface p-4"
              >
                <h3 className="font-heading text-body font-semibold">
                  {title(b.asset, b.direction, b.strike)}
                </h3>
                <p className="figure text-small">
                  {t('back.youAdded', { amount: formatUsd(BigInt(b.depositedRaw)) })}
                </p>
                <p className="text-small text-muted">
                  {b.state === 'open' && now !== null
                    ? t('back.stateOpen', { time: formatTime(b.endTs, { now }) })
                    : b.state === 'settling'
                      ? t('back.stateSettling')
                      : b.state === 'done'
                        ? t('back.stateDone')
                        : null}
                </p>
                {b.state === 'claimable' && b.claimRaw && (
                  <Button
                    fullWidth
                    loading={busy === b.pubkey}
                    disabledReason={disabledReason}
                    onClick={() =>
                      void run(b.pubkey, '/api/lp-claim-tx', {}, (raw) =>
                        t('back.claimed', { amount: formatUsd(BigInt(raw)) }),
                      )
                    }
                  >
                    {t('back.claim', { amount: formatUsd(BigInt(b.claimRaw)) })}
                  </Button>
                )}
                {error?.market === b.pubkey && (
                  <p role="alert" className="text-small text-warn">
                    {error.text}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {tx && (
        <TxStatus
          state={tx.state}
          signature={tx.signature}
          successText={tx.success}
          onDone={() => setTx(null)}
          onRetry={() => setTx(null)}
          onCheckAgain={() =>
            setTx((cur) => (cur ? { ...cur, state: 'pending', sentAt: nowMs() } : cur))
          }
        />
      )}
    </div>
  );
}
