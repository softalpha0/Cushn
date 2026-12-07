'use client';

import { useWallet } from '@solana/wallet-adapter-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  COVERAGE_OPTIONS,
  COVER_LENGTHS,
  type CoverLength,
  type CoveragePct,
  DEFAULT_CAPS,
  basisGap,
  coverSize,
  marketDirection,
  nextExpiry,
  suggestStrike,
  toBase,
} from 'core';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ChipGroup, type ChipOption } from '@/components/ui/ChipGroup';
import { CushionMeter } from '@/components/ui/CushionMeter';
import { QuoteBreakdown, type QuoteState } from '@/components/ui/QuoteBreakdown';
import { useConnectSheet } from '@/components/wallet/walletContext';
import { GetDevnetSol, GetTestUsdc } from '@/components/faucet/TestMoney';
import { ReviewSheet } from './ReviewSheet';
import { StrikeStepper } from './StrikeStepper';
import { TxStatus } from './TxStatus';
import { t } from '@/lib/copy';
import { IS_DEVNET } from '@/lib/faucet';
import { useOffline } from '@/lib/useOffline';
import { lengthForExpiry, parseCoverTarget, toDecimal } from '@/lib/cover';
import { formatPrice, formatTime, formatUsd } from '@/lib/format';
import {
  type PendingBuy,
  type TxState,
  acceptDisclosure,
  checkSignature,
  clearPending,
  hasAcceptedDisclosure,
  loadPending,
  nowMs,
  prepareBuy,
  savePending,
  signAndSend,
} from '@/lib/buy';
import { useNow } from '@/lib/useNow';
import {
  WorkerError,
  fetchConfig,
  fetchExposure,
  fetchMarkets,
  requestMarket,
  type MarketView,
} from '@/lib/worker';

/**
 * S-04 Cover builder (DESIGN Part C, F-02/F-03/F-12/F-13, UF-02/UF-04).
 * Prefilled from the position: suggested strike (BR-03), 1 hour, 100% coverage (BR-04).
 * Quote from /api/quote every 5 s, valid 15 s (BR-13). Missing market → "Open market" (D-1).
 */
const QUOTE_EVERY_MS = 5_000;
const QUOTE_VALID_SECS = 15;

interface QuoteJson {
  usdcInRaw: string;
  feeRaw: string;
  quotedAt: number;
  endTs: number;
}

type OpenState =
  | { kind: 'idle' }
  | { kind: 'opening'; since: number }
  | { kind: 'failed'; message: string; nearby: MarketView[] }
  | { kind: 'rateLimited'; until: number };

export function CoverBuilder() {
  const target = parseCoverTarget(useSearchParams());
  if (!target)
    return (
      <div className="grid gap-4">
        <p className="text-muted">{t('error.badCoverLink')}</p>
        <Link href="/positions" className="text-accent underline">
          {t('nav.positions')}
        </Link>
      </div>
    );
  return <Builder target={target} />;
}

function Builder({ target }: { target: NonNullable<ReturnType<typeof parseCoverTarget>> }) {
  const { asset, side, liq, margin } = target;
  const direction = marketDirection(side);
  const now = useNow(1_000);
  const queryClient = useQueryClient();
  const { publicKey, signMessage, signTransaction, connected } = useWallet();
  const openConnect = useConnectSheet();
  const router = useRouter();

  const prices = useQuery({
    queryKey: ['prices'],
    queryFn: async () => {
      const r = await fetch('/api/prices');
      if (!r.ok) throw new Error('prices');
      return (await r.json()) as Record<string, string>;
    },
    refetchInterval: QUOTE_EVERY_MS,
  });
  const config = useQuery({
    queryKey: ['worker-config'],
    queryFn: fetchConfig,
    refetchInterval: 30_000,
  });
  // Feature 26: room left under Cushn's exposure limits for this asset + direction.
  const exposure = useQuery({
    queryKey: ['exposure', asset, direction],
    queryFn: () => fetchExposure(asset, direction),
    refetchInterval: 15_000,
  });
  const markets = useQuery({
    queryKey: ['markets', asset, direction],
    queryFn: () => fetchMarkets(asset, direction),
    refetchInterval: 15_000,
  });

  const price = prices.data?.[asset] ? BigInt(prices.data[asset]) : null;
  const [length, setLength] = useState<CoverLength>('1h');
  const [coverage, setCoverage] = useState<CoveragePct>(100);
  const [chosenStrike, setChosenStrike] = useState<bigint | null>(null);
  const [gapAccepted, setGapAccepted] = useState(false);
  const [open, setOpen] = useState<OpenState>({ kind: 'idle' });
  const [announce, setAnnounce] = useState<'polite' | 'off'>('off');

  // S-05 / S-06 buy flow state
  const [review, setReview] = useState<{
    costRaw: bigint;
    firstTime: boolean;
    feeLamports: number | null;
    error: string | null;
    blocked: boolean;
    /** Feature 24: which test money would fix the error (devnet). */
    need?: 'usdc' | 'sol';
  } | null>(null);
  const [waitingWallet, setWaitingWallet] = useState(false);
  const [tx, setTx] = useState<{ state: TxState; pending: PendingBuy } | null>(null);

  // A refresh during "pending" resumes from the stored signature (S-06).
  useEffect(() => {
    const p = loadPending();
    if (!p) return;
    const id = setTimeout(() => setTx({ state: 'pending', pending: p }), 0);
    return () => clearTimeout(id);
  }, []);

  // Poll the signature every 2 s for up to 60 s (C-17).
  const pendingSig = tx?.state === 'pending' ? tx.pending.signature : null;
  useEffect(() => {
    if (!pendingSig || !tx) return;
    const sentAt = tx.pending.sentAt;
    const id = setInterval(async () => {
      try {
        const st = await checkSignature(pendingSig);
        if (st !== 'pending') {
          if (st === 'success') clearPending();
          setTx((cur) => (cur ? { ...cur, state: st } : cur));
        } else if (Date.now() - sentAt > 60_000) {
          setTx((cur) => (cur ? { ...cur, state: 'timeout' } : cur));
        }
      } catch {
        /* network blip: try again next tick */
      }
    }, 2_000);
    return () => clearInterval(id);
  }, [pendingSig, tx]);

  // Suggested strike (BR-03) until the trader moves it.
  const suggested = useMemo(() => {
    if (price === null) return null;
    try {
      return suggestStrike({ asset, side, liq, price }).strike;
    } catch {
      return null;
    }
  }, [asset, side, liq, price]);
  const strike = chosenStrike ?? suggested;

  const expiry = now === null ? null : nextExpiry(length, now);
  const live = useMemo(
    () => (markets.data ?? []).map((m) => ({ ...m, strikeBase: toBase(m.strike) })),
    [markets.data],
  );
  const findMarket = (s: bigint | null, end: number | null) =>
    s === null || end === null
      ? undefined
      : live.find((m) => m.strikeBase === s && m.endTs === end);
  const market = findMarket(strike, expiry);

  const caps = config.data
    ? { short: config.data.caps.short, long: config.data.caps.long }
    : DEFAULT_CAPS;
  const room = exposure.data?.roomTokens ?? null;
  const withRoom = (tokens: number) => (room !== null ? Math.min(tokens, room) : tokens);
  const baseSize = coverSize(margin, coverage, length, caps);
  const exposureLimited = room !== null && room < baseSize.tokens;
  const size = { ...baseSize, tokens: withRoom(baseSize.tokens) };
  const exposureFull = room === 0;
  const dirWord = t(direction === 'down' ? 'builder.dirDown' : 'builder.dirUp');
  const gap = strike !== null ? basisGap({ strike, liq, side }) : null;
  const capReached = config.data?.newMarkets
    ? config.data.newMarkets.today >= config.data.newMarkets.limit
    : false;

  const quote = useQuery({
    queryKey: ['quote', market?.pubkey, size.tokens],
    queryFn: async () => {
      const r = await fetch(`/api/quote?market=${market!.pubkey}&tokens=${size.tokens}`);
      if (!r.ok) throw new Error('quote');
      return (await r.json()) as QuoteJson;
    },
    enabled: Boolean(market) && size.tokens > 0,
    refetchInterval: QUOTE_EVERY_MS,
  });

  const changed =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      setAnnounce('polite'); // announce only user-driven changes (A-23)
      setGapAccepted(false);
      fn(v);
    };

  let state: QuoteState;
  if (open.kind === 'opening') state = 'opening';
  else if (!market) state = 'loading';
  else if (quote.data && now !== null && now - quote.data.quotedAt > QUOTE_VALID_SECS)
    state = 'expired';
  else if (quote.data) state = quote.isFetching ? 'refreshing' : 'ready';
  else if (quote.isError) state = 'unavailable';
  else state = 'loading';

  const nextRefreshIn =
    quote.data && now !== null
      ? Math.max(0, Math.ceil((quote.dataUpdatedAt + QUOTE_EVERY_MS) / 1000) - now)
      : undefined;

  const lengthOptions: ChipOption<CoverLength>[] = COVER_LENGTHS.map((l) => {
    const end = now === null ? null : nextExpiry(l, now);
    const exists = Boolean(findMarket(strike, end));
    const status: ChipOption<CoverLength>['status'] = exists
      ? 'available'
      : capReached
        ? 'disabled'
        : 'new';
    return {
      value: l,
      label: t(`builder.length.${l}`),
      description:
        end !== null && now !== null
          ? t('builder.endsAt', { time: formatTime(end, { now }) })
          : undefined,
      status,
    };
  });

  async function openMarket() {
    if (!connected || !publicKey || !signMessage) return openConnect();
    if (strike === null || expiry === null) return;
    setOpen({ kind: 'opening', since: now ?? 0 });
    try {
      await requestMarket({
        wallet: publicKey.toBase58(),
        signMessage,
        asset,
        direction,
        strike: toDecimal(strike),
        expiry,
      });
      // "ready" or "creating": either way, poll the list until the market shows up.
      for (let i = 0; i < 20; i++) {
        const list = await queryClient.fetchQuery({
          queryKey: ['markets', asset, direction],
          queryFn: () => fetchMarkets(asset, direction),
          staleTime: 0,
        });
        if (list.some((m) => toBase(m.strike) === strike && m.endTs === expiry)) break;
        await new Promise((r) => setTimeout(r, 2_000));
      }
      setOpen({ kind: 'idle' });
    } catch (e) {
      if (
        e instanceof Error &&
        /reject|cancel|denied/i.test(e.message) &&
        !(e instanceof WorkerError)
      ) {
        setOpen({ kind: 'failed', message: t('error.E-01'), nearby: [] });
      } else if (e instanceof WorkerError && e.code === 'RATE_LIMITED') {
        setOpen({
          kind: 'rateLimited',
          until: (now ?? 0) + (e.retryAfter ?? 30),
        });
      } else {
        // E-09: list the nearest open markets (each tappable).
        const nearby = [...live]
          .filter((m) => lengthForExpiry(m.endTs, now ?? 0) !== null)
          .sort((a, b) => {
            const da =
              a.strikeBase > (strike ?? 0n)
                ? a.strikeBase - (strike ?? 0n)
                : (strike ?? 0n) - a.strikeBase;
            const db =
              b.strikeBase > (strike ?? 0n)
                ? b.strikeBase - (strike ?? 0n)
                : (strike ?? 0n) - b.strikeBase;
            return da < db ? -1 : da > db ? 1 : a.endTs - b.endTs;
          })
          .slice(0, 3);
        setOpen({
          kind: 'failed',
          message: t(nearby.length ? 'error.E-09' : 'error.E-09none'),
          nearby,
        });
      }
    }
  }

  const usd = (raw: string | bigint) => formatUsd(BigInt(raw));

  function errorText(
    code: string,
    extra: Record<string, string>,
  ): { text: string; blocked: boolean; need?: 'usdc' | 'sol' } {
    switch (code) {
      case 'NOT_ENOUGH_USDC':
        return {
          // Devnet: name the token (testers often hold Circle devnet USDC, which can't be used).
          text: t(IS_DEVNET ? 'error.E-02devnet' : 'error.E-02', {
            need: usd(extra.needRaw ?? '0'),
            have: usd(extra.haveRaw ?? '0'),
          }),
          blocked: true,
          need: 'usdc',
        };
      case 'NOT_ENOUGH_SOL':
        return { text: t('error.E-04'), blocked: true, need: 'sol' };
      case 'PRICE_CHANGED':
        return { text: t('error.E-05', { new: usd(extra.newUsdcInRaw ?? '0') }), blocked: false };
      case 'MARKET_CLOSED':
      case 'MARKET_TOUCHED': // bug 11: touched markets are closed to new cover (BR-14)
        return { text: t('error.E-06'), blocked: true };
      case 'BUYING_PAUSED':
        return { text: t('banner.buyingPaused'), blocked: true };
      case 'EXPOSURE_FULL': // Feature 26
        return {
          text: t('error.exposureFull', { room: usd(BigInt(extra.room ?? '0') * 1_000_000n) }),
          blocked: true,
        };
      default:
        return { text: t('error.generic'), blocked: false };
    }
  }

  async function openReview() {
    if (!market || !quote.data || !publicKey) return;
    const wallet = publicKey.toBase58();
    const costRaw = BigInt(quote.data.usdcInRaw);
    setReview({
      costRaw,
      firstTime: !hasAcceptedDisclosure(wallet),
      feeLamports: null,
      error: null,
      blocked: false,
    });
    const r = await prepareBuy({
      market: market.pubkey,
      tokens: size.tokens,
      wallet,
      dryRun: true,
    });
    setReview((cur) => {
      if (!cur) return cur;
      if (r.ok) return { ...cur, feeLamports: r.feeLamports, costRaw: BigInt(r.quote.usdcInRaw) };
      const e = errorText(r.code, r.extra);
      return { ...cur, error: e.text, blocked: e.blocked, need: e.need };
    });
  }

  async function confirmBuy() {
    if (!review || !market || !publicKey || !signTransaction || waitingWallet || strike === null)
      return;
    setWaitingWallet(true); // double-tap protection: one request until the wallet returns
    const wallet = publicKey.toBase58();
    try {
      const r = await prepareBuy({
        market: market.pubkey,
        tokens: size.tokens,
        wallet,
        shownUsdcInRaw: review.costRaw.toString(),
      });
      if (!r.ok || !r.tx) {
        const e = r.ok ? errorText('', {}) : errorText(r.code, r.extra);
        setReview((cur) =>
          cur
            ? {
                ...cur,
                error: e.text,
                blocked: e.blocked,
                need: e.need,
                // E-05: show the new price; the next tap confirms it.
                costRaw:
                  !r.ok && r.code === 'PRICE_CHANGED'
                    ? BigInt(r.extra.newUsdcInRaw ?? cur.costRaw)
                    : cur.costRaw,
              }
            : cur,
        );
        return;
      }
      const signature = await signAndSend(r.tx, signTransaction);
      if (review.firstTime) acceptDisclosure(wallet);
      const pending: PendingBuy = {
        signature,
        market: market.pubkey,
        sentAt: nowMs(),
        asset,
        strike: formatPrice(asset, strike),
        endTs: r.quote.endTs,
        payout: formatUsd(BigInt(size.tokens) * 1_000_000n),
      };
      savePending(pending);
      setReview(null);
      setTx({ state: 'pending', pending });
    } catch (e) {
      const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e);
      const text = /reject|cancel|denied|declined/i.test(msg)
        ? t('error.E-01')
        : /Slippage|0x1777/.test(msg)
          ? t('error.E-05', { new: '…' })
          : t('error.E-07');
      setReview((cur) => (cur ? { ...cur, error: text } : cur));
    } finally {
      setWaitingWallet(false);
    }
  }

  function pickMarket(m: MarketView) {
    const l = now === null ? null : lengthForExpiry(m.endTs, now);
    if (l) setLength(l);
    setChosenStrike(toBase(m.strike));
    setOpen({ kind: 'idle' });
  }

  const paused = config.data?.buyingPaused ?? false;
  const offline = useOffline();
  const rateWait = open.kind === 'rateLimited' && now !== null ? Math.max(0, open.until - now) : 0;

  return (
    <div className="mx-auto grid w-full max-w-xl min-w-0 gap-6 pb-56 [&>*]:min-w-0">
      <div>
        <Link href="/positions" className="inline-flex h-11 items-center gap-2 text-muted">
          <ArrowLeft aria-hidden="true" className="size-5" />
          {t('common.back')}
        </Link>
        <h1 className="mt-2 font-heading text-h1 font-bold">
          {t('builder.title', { asset, side })}
        </h1>
        <p className="figure mt-1 text-small text-muted">
          {t('builder.header', { liq: formatPrice(asset, liq), margin: formatUsd(margin) })}
        </p>
      </div>

      {strike !== null ? (
        <CushionMeter asset={asset} side={side} price={price} strike={strike} liq={liq} />
      ) : (
        <p className="text-muted">{prices.isError ? t('meter.noData') : '…'}</p>
      )}

      <div>
        <p aria-hidden="true" className="mb-2 text-label text-muted">
          {t('builder.lengthLabel')}
        </p>
        <ChipGroup
          label={t('builder.lengthLabel')}
          options={lengthOptions}
          value={length}
          onChange={changed(setLength)}
          scroll
        />
        {expiry !== null && now !== null && (
          <p className="figure mt-2 text-small text-muted">
            {t('builder.endsAt', { time: formatTime(expiry, { now }) })}
          </p>
        )}
      </div>

      {strike !== null && price !== null && (
        <StrikeStepper
          asset={asset}
          side={side}
          value={strike}
          price={price}
          marketExists={Boolean(market)}
          onChange={changed(setChosenStrike)}
        />
      )}
      {gap?.warn && !market && (
        <p className="-mt-3 text-center text-small text-warn">
          {gap.beyondLiq ? t('builder.beyondLiqWarn') : t('builder.gapWarn')}
        </p>
      )}

      <div>
        <p aria-hidden="true" className="mb-2 text-label text-muted">
          {t('builder.coverageLabel')}
        </p>
        <ChipGroup
          label={t('builder.coverageLabel')}
          options={COVERAGE_OPTIONS.map((c) => ({
            value: c,
            label: `$${withRoom(coverSize(margin, c, length, caps).tokens).toLocaleString('en-US')} · ${c}%`,
          }))}
          value={coverage}
          onChange={changed(setCoverage)}
        />
        <p className="mt-2 text-small text-muted">{t('builder.coverageHint')}</p>
        {exposureFull ? (
          <p className="mt-2 text-small text-warn">
            {t('builder.exposureFull', { asset, dir: dirWord })}
          </p>
        ) : (
          exposureLimited && (
            <p className="mt-2 text-small text-warn">
              {t('builder.exposureNote', {
                room: formatUsd(BigInt(size.tokens) * 1_000_000n),
                asset,
                dir: dirWord,
              })}
            </p>
          )
        )}
        {size.capped && !exposureLimited && (
          <p className="mt-2 text-small text-warn">
            {t('builder.capNote', { cap: String(size.cap) })}
          </p>
        )}
      </div>

      {(market || open.kind === 'opening') && now !== null && !exposureFull && (
        <QuoteBreakdown
          state={state}
          now={now}
          announce={announce}
          nextRefreshIn={nextRefreshIn}
          openingSecs={open.kind === 'opening' ? Math.max(0, now - open.since) : 0}
          summary={
            quote.data && strike !== null
              ? t('builder.summary', {
                  total: formatUsd(BigInt(quote.data.usdcInRaw) + BigInt(quote.data.feeRaw)),
                  asset,
                  move: t(direction === 'down' ? 'builder.moveDown' : 'builder.moveUp'),
                  strike: formatPrice(asset, strike),
                  time: formatTime(quote.data.endTs, { now }),
                  payout: formatUsd(BigInt(size.tokens) * 1_000_000n),
                })
              : undefined
          }
          quote={
            quote.data
              ? {
                  costUsd: BigInt(quote.data.usdcInRaw),
                  feeUsd: BigInt(quote.data.feeRaw),
                  payoutUsd: BigInt(size.tokens) * 1_000_000n,
                  endTs: quote.data.endTs,
                  gap: gap ?? undefined,
                }
              : undefined
          }
        />
      )}

      {open.kind === 'failed' && (
        <div role="alert" className="grid gap-2 rounded-md border border-border bg-surface p-4">
          <p>{open.message}</p>
          {open.nearby.map((m) => (
            <button
              key={m.pubkey}
              type="button"
              onClick={() => pickMarket(m)}
              className="figure h-11 rounded-sm bg-surface-2 px-3 text-left text-small"
            >
              {formatPrice(asset, toBase(m.strike))} ·{' '}
              {now !== null && t('builder.endsAt', { time: formatTime(m.endTs, { now }) })}
            </button>
          ))}
        </div>
      )}

      {gap?.warn && market && !gapAccepted && (
        <Button variant="secondary" fullWidth onClick={() => setGapAccepted(true)}>
          {t('builder.gapContinue')}
        </Button>
      )}

      {/* C-24 sticky action bar */}
      <div className="fixed inset-x-0 bottom-16 z-10 border-t border-border bg-bg/95 px-4 py-3 backdrop-blur lg:bottom-0">
        <div className="mx-auto max-w-xl">
          {!market ? (
            <Button
              fullWidth
              loading={open.kind === 'opening'}
              loadingLabel={t('builder.opening', {
                s: String(
                  open.kind === 'opening' && now !== null ? Math.max(0, now - open.since) : 0,
                ),
              })}
              disabledReason={
                offline
                  ? t('offline.disabled')
                  : paused
                    ? t('banner.buyingPaused')
                    : exposureFull
                      ? t('builder.exposureFull', { asset, dir: dirWord })
                      : capReached
                        ? t('builder.capReached')
                        : rateWait > 0
                          ? t('error.E-12', { s: String(rateWait) })
                          : strike === null
                            ? t('meter.noData')
                            : undefined
              }
              onClick={() => void openMarket()}
            >
              {connected ? t('builder.openMarket') : t('landing.cta')}
            </Button>
          ) : state === 'expired' ? (
            <Button fullWidth onClick={() => void quote.refetch()}>
              {t('builder.refreshQuote')}
            </Button>
          ) : (
            <Button
              fullWidth
              disabledReason={
                offline
                  ? t('offline.disabled')
                  : paused
                    ? t('banner.buyingPaused')
                    : exposureFull
                      ? t('builder.exposureFull', { asset, dir: dirWord })
                      : gap?.warn && !gapAccepted
                        ? t('builder.gapContinue')
                        : undefined
              }
              disabled={state !== 'ready' && state !== 'refreshing'}
              onClick={() => (connected ? void openReview() : openConnect())}
            >
              {connected ? t('builder.review') : t('landing.cta')}
            </Button>
          )}
        </div>
      </div>

      {review && strike !== null && now !== null && quote.data && (
        <ReviewSheet
          open
          onClose={() => !waitingWallet && setReview(null)}
          asset={asset}
          strike={strike}
          endTs={quote.data.endTs}
          now={now}
          costRaw={review.costRaw}
          payoutRaw={BigInt(size.tokens) * 1_000_000n}
          feeLamports={review.feeLamports}
          firstTime={review.firstTime}
          waitingWallet={waitingWallet}
          error={review.error}
          blocked={review.blocked}
          errorAction={
            !publicKey ? undefined : review.need === 'usdc' ? (
              // Re-check the balance a few seconds after the faucet sends.
              <GetTestUsdc
                wallet={publicKey.toBase58()}
                onSent={() => setTimeout(() => void openReview(), 5_000)}
              />
            ) : review.need === 'sol' ? (
              <GetDevnetSol />
            ) : undefined
          }
          onConfirm={() => void confirmBuy()}
        />
      )}

      {tx && (
        <TxStatus
          state={tx.state}
          signature={tx.pending.signature}
          successText={t('tx.successBuy', {
            payout: tx.pending.payout,
            asset: tx.pending.asset,
            strike: tx.pending.strike,
            time: now !== null ? formatTime(tx.pending.endTs, { now }) : '',
          })}
          onDone={() => {
            clearPending();
            setTx(null);
            router.push('/positions');
          }}
          onViewCover={
            tx.pending.market
              ? () => {
                  const m = tx.pending.market!;
                  clearPending();
                  setTx(null);
                  router.push(`/covers/${m}`);
                }
              : undefined
          }
          onRetry={() => {
            clearPending();
            setTx(null);
            void quote.refetch();
          }}
          onCheckAgain={() =>
            setTx((cur) =>
              cur
                ? { ...cur, state: 'pending', pending: { ...cur.pending, sentAt: nowMs() } }
                : cur,
            )
          }
        />
      )}
    </div>
  );
}
