import type { BasisGap } from 'core';
import { t } from '@/lib/copy';
import { formatMultiple, formatPct, formatTime, formatUsd, spokenUsd } from '@/lib/format';

/**
 * C-06 QuoteBreakdown: the money summary (DESIGN Part D).
 * Never shows a cost without its fee row; never shows a stale quote as current.
 */
export interface QuoteView {
  costUsd: bigint;
  feeUsd: bigint;
  payoutUsd: bigint;
  endTs: number;
  gap?: BasisGap;
}

export type QuoteState = 'loading' | 'ready' | 'refreshing' | 'expired' | 'unavailable' | 'opening';

export interface QuoteBreakdownProps {
  quote?: QuoteView;
  state: QuoteState;
  /** Seconds to the next refresh ("New price in 4s"). */
  nextRefreshIn?: number;
  /** Seconds since "Open market" was tapped. */
  openingSecs?: number;
  now: number;
  timeZone?: string;
  /** 'polite' only after a user-driven change, so 5-second refreshes aren't read aloud (A-23). */
  announce?: 'polite' | 'off';
  /** Plain-words line on top: "You pay $8.16 now. If SOL falls to $66 … you get $100." (Dec 7) */
  summary?: string;
}

function Row({
  label,
  value,
  spoken,
  big,
  stale,
}: {
  label: string;
  value: string;
  spoken?: string;
  big?: boolean;
  /** Expired quote: faint colour (still ≥ 4.5:1 contrast) and the cost struck through. */
  stale?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className={stale ? 'text-faint' : 'text-muted'}>{label}</dt>
      <dd
        aria-label={spoken}
        className={`figure ${big ? 'text-figure-xl font-semibold' : 'text-figure'} ${stale ? 'text-faint' : ''} ${stale && big ? 'line-through' : ''}`}
      >
        {value}
      </dd>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="grid gap-3 py-1" aria-hidden="true">
      <div className="h-11 w-2/3 animate-pulse rounded-sm bg-surface-2" />
      <div className="h-5 w-full animate-pulse rounded-sm bg-surface-2" />
      <div className="h-5 w-full animate-pulse rounded-sm bg-surface-2" />
      <div className="h-5 w-full animate-pulse rounded-sm bg-surface-2" />
    </div>
  );
}

export function QuoteBreakdown({
  quote,
  state,
  nextRefreshIn,
  openingSecs = 0,
  now,
  timeZone,
  announce = 'off',
  summary,
}: QuoteBreakdownProps) {
  const showNumbers = quote && (state === 'ready' || state === 'refreshing' || state === 'expired');
  const stale = state === 'expired';
  return (
    <section aria-live={announce} className="rounded-md border border-border bg-surface p-4">
      {state === 'loading' && <Skeleton />}
      {state === 'opening' && (
        <>
          <Skeleton />
          <p className="mt-2 text-small text-muted">
            {t('builder.opening', { s: String(openingSecs) })}
          </p>
        </>
      )}
      {state === 'unavailable' && <p className="text-muted">{t('error.quoteUnavailable')}</p>}
      {showNumbers && (
        <div className="transition-colors duration-[var(--dur-base)]">
          {summary && (
            <p className={`mb-3 text-body font-semibold ${stale ? 'text-faint' : 'text-text'}`}>
              {summary}
            </p>
          )}
          <dl>
            <Row
              label={t('builder.youPay')}
              value={formatUsd(quote.costUsd)}
              spoken={spokenUsd(quote.costUsd)}
              big
              stale={stale}
            />
            <Row
              label={t('builder.paidIfHit')}
              value={formatUsd(quote.payoutUsd)}
              spoken={spokenUsd(quote.payoutUsd)}
              stale={stale}
            />
            <Row
              label={t('builder.fee')}
              value={formatUsd(quote.feeUsd)}
              spoken={spokenUsd(quote.feeUsd)}
              stale={stale}
            />
            <Row
              label={t('builder.payoutAt')}
              value={formatTime(quote.endTs, { now, timeZone })}
              stale={stale}
            />
          </dl>
          {formatMultiple(quote.payoutUsd, quote.costUsd) && (
            <p className={`text-small ${stale ? 'text-faint' : 'text-muted'}`}>
              {t('builder.multiple', { x: formatMultiple(quote.payoutUsd, quote.costUsd)! })}
            </p>
          )}
          {quote.gap && (
            <p
              className={`mt-2 text-small ${stale ? 'text-faint' : quote.gap.warn ? 'text-warn' : 'text-muted'}`}
            >
              {quote.gap.beyondLiq
                ? t('builder.beyondLiqWarn')
                : quote.gap.warn
                  ? t('builder.gapWarn')
                  : t('builder.bestMatch', { gap: formatPct(quote.gap.gapBps / 10_000) })}
            </p>
          )}
        </div>
      )}
      {state === 'expired' && (
        <p className="mt-2 text-small text-text">{t('builder.quoteExpired')}</p>
      )}
      {(state === 'ready' || state === 'refreshing') && nextRefreshIn !== undefined && (
        <p className="mt-2 text-small text-muted">
          {t('builder.nextPrice', { s: String(nextRefreshIn) })}
        </p>
      )}
    </section>
  );
}
