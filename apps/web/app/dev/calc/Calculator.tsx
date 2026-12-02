'use client';

import {
  type Asset,
  type CoveragePct,
  type Side,
  COVERAGE_OPTIONS,
  COVER_LENGTHS,
  basisGap,
  coverSize,
  distanceBps,
  estimateLiquidationPrice,
  nextExpiry,
  stepStrike,
  suggestStrike,
  toBase,
} from 'core';
import { useEffect, useMemo, useState } from 'react';
import { formatPct, formatPrice, formatUsd } from '@/lib/format';

// 🧪 Temporary dev tool: plain text labels on purpose (not product copy).
const ASSET_OPTIONS: Asset[] = ['SOL', 'ETH', 'BTC'];

function parseDollars(text: string): bigint | null {
  try {
    return toBase(text.replace(/[,\s]/g, ''));
  } catch {
    return null;
  }
}

function Field(props: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label htmlFor={props.id} className="block">
      <span className="text-label text-muted">{props.label}</span>
      <input
        id={props.id}
        inputMode="decimal"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        className="figure mt-1 h-11 w-full rounded-sm border border-border-strong bg-surface-2 px-3 text-body"
      />
    </label>
  );
}

function Choice<T extends string | number>(props: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  format?: (v: T) => string;
}) {
  return (
    <fieldset>
      <legend className="text-label text-muted">{props.label}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {props.options.map((o) => (
          <button
            key={String(o)}
            type="button"
            aria-pressed={o === props.value}
            onClick={() => props.onChange(o)}
            className={`min-h-11 rounded-pill border px-4 text-body ${
              o === props.value
                ? 'border-accent bg-surface-2 text-text'
                : 'border-border-strong text-muted'
            }`}
          >
            {props.format ? props.format(o) : String(o)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

const timeFmt = (ts: number) =>
  `${new Date(ts * 1000).toLocaleString()} (${new Date(ts * 1000).toISOString().slice(0, 16).replace('T', ' ')} UTC)`;

export function Calculator() {
  const [asset, setAsset] = useState<Asset>('SOL');
  const [side, setSide] = useState<Side>('long');
  const [entry, setEntry] = useState('150');
  const [price, setPrice] = useState('150');
  const [leverage, setLeverage] = useState('10');
  const [margin, setMargin] = useState('100');
  const [coverage, setCoverage] = useState<CoveragePct>(100);
  const [offset, setOffset] = useState(0); // grid steps away from the suggestion
  // Clock read after mount (not during render) so server and browser HTML match; refreshed every 30 s.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Math.floor(Date.now() / 1000));
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  const result = useMemo(() => {
    const e = parseDollars(entry);
    const p = parseDollars(price);
    const m = parseDollars(margin);
    const lev = Number(leverage);
    if (e === null || p === null || m === null || !Number.isFinite(lev)) {
      return { error: 'Enter plain numbers, like 143.20.' };
    }
    try {
      const liq = estimateLiquidationPrice(e, lev, side);
      const suggestion = suggestStrike({ asset, side, liq, price: p });
      let strike = suggestion.strike;
      let applied = 0;
      for (let i = 0; i < Math.abs(offset); i++) {
        const next = stepStrike({
          asset,
          side,
          strike,
          price: p,
          move: offset > 0 ? 'up' : 'down',
        });
        if (next === null) break;
        strike = next;
        applied++;
      }
      return {
        liq,
        suggestion,
        strike,
        stepped: applied * Math.sign(offset),
        gap: basisGap({ strike, liq, side }),
        liqDistance: distanceBps(p, liq),
        strikeDistance: distanceBps(p, strike),
        sizes: COVER_LENGTHS.map((length) => ({
          length,
          size: coverSize(m, coverage, length),
          end: now === null ? null : nextExpiry(length, now),
        })),
      };
    } catch (err) {
      return { error: err instanceof Error ? err.message : String(err) };
    }
  }, [asset, side, entry, price, leverage, margin, coverage, offset, now]);

  return (
    <div className="mt-6 grid gap-6">
      <div className="grid gap-4 rounded-md border border-border bg-surface p-4">
        <Choice
          label="Asset"
          options={ASSET_OPTIONS}
          value={asset}
          onChange={(a) => {
            setAsset(a);
            setOffset(0);
          }}
        />
        <Choice
          label="Side"
          options={['long', 'short'] as const}
          value={side}
          onChange={(s) => {
            setSide(s);
            setOffset(0);
          }}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field id="entry" label="Entry price ($)" value={entry} onChange={setEntry} />
          <Field id="price" label="Current price ($)" value={price} onChange={setPrice} />
          <Field id="lev" label="Leverage (x)" value={leverage} onChange={setLeverage} />
          <Field id="margin" label="Margin ($)" value={margin} onChange={setMargin} />
        </div>
        <Choice
          label="Coverage"
          options={COVERAGE_OPTIONS}
          value={coverage}
          onChange={setCoverage}
          format={(c) => `${c}%`}
        />
      </div>

      {'error' in result ? (
        <p role="alert" className="text-danger">
          {result.error}
        </p>
      ) : (
        <section
          aria-live="polite"
          className="grid gap-4 rounded-md border border-border bg-surface p-4"
        >
          <dl className="grid grid-cols-2 gap-3">
            <dt className="text-muted">Liquidation (estimate)</dt>
            <dd className="figure">
              {formatPrice(asset, result.liq)} · {formatPct(result.liqDistance / 10_000)} away
            </dd>
            <dt className="text-muted">Market</dt>
            <dd>
              {result.suggestion.direction === 'down'
                ? 'Down (touch at or below)'
                : 'Up (touch at or above)'}
            </dd>
            <dt className="text-muted">Suggested strike</dt>
            <dd className="figure">
              {formatPrice(asset, result.suggestion.strike)}
              {result.suggestion.adjustedForPrice ? ' (moved away from price: 0.5% rule)' : ''}
            </dd>
            <dt className="text-muted">Strike used</dt>
            <dd className="figure">
              {formatPrice(asset, result.strike)} · {formatPct(result.strikeDistance / 10_000)} from
              price
            </dd>
            <dt className="text-muted">Basis gap</dt>
            <dd className={`figure ${result.gap.warn ? 'text-warn' : ''}`}>
              {formatPct(result.gap.gapBps / 10_000)}
              {result.gap.beyondLiq ? ' · past liquidation' : ''}
              {result.gap.warn ? ' · warning' : ''}
            </dd>
          </dl>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setOffset((o) => o - 1)}
              className="min-h-11 rounded-pill bg-surface-2 px-4"
            >
              Strike −
            </button>
            <button
              type="button"
              onClick={() => setOffset((o) => o + 1)}
              className="min-h-11 rounded-pill bg-surface-2 px-4"
            >
              Strike +
            </button>
            <button
              type="button"
              onClick={() => setOffset(0)}
              className="min-h-11 rounded-pill px-4 text-muted"
            >
              Reset
            </button>
          </div>
          <table className="w-full text-left text-small">
            <thead className="text-muted">
              <tr>
                <th className="py-1">Length</th>
                <th>Tokens (payout)</th>
                <th>Ends</th>
              </tr>
            </thead>
            <tbody>
              {result.sizes.map(({ length, size, end }) => (
                <tr key={length} className="border-t border-border">
                  <td className="py-2">{length}</td>
                  <td className="figure">
                    {size.tokens} ({formatUsd(BigInt(size.tokens) * 1_000_000n)})
                    {size.capped ? ` · capped at ${size.cap}` : ''}
                  </td>
                  <td>{end === null ? '…' : timeFmt(end)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
