'use client';

import { useWallet } from '@solana/wallet-adapter-react';
import {
  type Asset,
  type CoverLength,
  type Direction,
  COVER_LENGTHS,
  STRIKE_STEP,
  ceilTo,
  floorTo,
  nextExpiry,
  toBase,
} from 'core';
import { useCallback, useEffect, useState } from 'react';
import { formatPrice } from '@/lib/format';
import { useNow } from '@/lib/useNow';

// 🧪 Temporary dev tool: plain text labels on purpose (not product copy).
const WORKER = process.env.NEXT_PUBLIC_WORKER_URL ?? 'http://localhost:4000';
const ASSETS: Asset[] = ['SOL', 'ETH', 'BTC'];

interface MarketView {
  pubkey: string;
  asset: Asset;
  direction: Direction;
  strike: string;
  endTs: number;
  status: string;
  seedUsdc: string;
}

const explorer = (address: string) =>
  `https://explorer.solana.com/address/${address}?cluster=devnet`;
const utc = (ts: number) =>
  new Date(ts * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

/** About 5% away from the price, on the grid (a valid default strike). */
function defaultStrike(asset: Asset, direction: Direction, price: bigint): string {
  const step = STRIKE_STEP[asset];
  const v =
    direction === 'down'
      ? floorTo((price * 95n) / 100n, step)
      : ceilTo((price * 105n) / 100n, step);
  const whole = v / 1_000_000n;
  const frac = (v % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : `${whole}`;
}

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export function KeeperTester() {
  const { publicKey, signMessage, connected } = useWallet();
  const now = useNow(5_000);
  const [asset, setAsset] = useState<Asset>('SOL');
  const [direction, setDirection] = useState<Direction>('down');
  const [length, setLength] = useState<CoverLength>('1h');
  const [strike, setStrike] = useState('');
  const [prices, setPrices] = useState<Partial<Record<Asset, bigint>>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; status: number; body: unknown } | null>(null);
  const [markets, setMarkets] = useState<MarketView[] | null>(null);
  const [marketsError, setMarketsError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/dev/keeper/price')
      .then((r) => r.json() as Promise<Record<string, string>>)
      .then((p) => setPrices(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, BigInt(v)]))))
      .catch(() => setPrices({}));
  }, []);

  const price = prices[asset];
  const expiry = now === null ? null : nextExpiry(length, now);

  const loadMarkets = useCallback(async () => {
    try {
      const r = await fetch(`${WORKER}/markets`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      setMarkets((await r.json()) as MarketView[]);
      setMarketsError(null);
    } catch (e) {
      setMarketsError(e instanceof Error ? e.message : String(e));
    }
  }, []);
  useEffect(() => {
    const first = setTimeout(() => void loadMarkets(), 0);
    return () => clearTimeout(first);
  }, [loadMarkets]);

  async function request() {
    if (!publicKey || !signMessage || expiry === null) return;
    setBusy(true);
    setResult(null);
    try {
      const wallet = publicKey.toBase58();
      const n = await fetch(`${WORKER}/auth/nonce?wallet=${wallet}`);
      const { nonce } = (await n.json()) as { nonce: string };
      const sig = await signMessage(new TextEncoder().encode(`Cushn request: ${nonce}`));
      const res = await fetch(`${WORKER}/markets/request`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          asset,
          direction,
          strike,
          expiry,
          wallet,
          nonce,
          signature: toBase64(sig),
        }),
      });
      setResult({ ok: res.ok, status: res.status, body: await res.json() });
      void loadMarkets();
    } catch (e) {
      setResult({ ok: false, status: 0, body: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  }

  let strikeValid = false;
  try {
    strikeValid = toBase(strike) > 0n;
  } catch {
    strikeValid = false;
  }

  const select =
    'figure mt-1 h-11 w-full rounded-sm border border-border-strong bg-surface-2 px-3 text-body';
  const body = result?.body as { pubkey?: string } | undefined;

  return (
    <div className="mt-6 grid gap-6">
      <div className="grid gap-4 rounded-md border border-border bg-surface p-4">
        <p className="text-small text-muted">
          Worker: <code>{WORKER}</code>
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="block">
            <span className="text-label text-muted">Asset</span>
            <select
              className={select}
              value={asset}
              onChange={(e) => setAsset(e.target.value as Asset)}
            >
              {ASSETS.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-label text-muted">Direction</span>
            <select
              className={select}
              value={direction}
              onChange={(e) => setDirection(e.target.value as Direction)}
            >
              <option value="down">down (covers a long)</option>
              <option value="up">up (covers a short)</option>
            </select>
          </label>
          <label className="block">
            <span className="text-label text-muted">Length</span>
            <select
              className={select}
              value={length}
              onChange={(e) => setLength(e.target.value as CoverLength)}
            >
              {COVER_LENGTHS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-label text-muted">Strike ($)</span>
            <input
              className={select}
              inputMode="decimal"
              value={strike}
              placeholder="e.g. 143.5"
              onChange={(e) => setStrike(e.target.value.trim())}
            />
          </label>
        </div>
        <p className="text-small">
          {price !== undefined ? (
            <>
              {asset} now: <span className="figure">{formatPrice(asset, price)}</span> ·{' '}
              <button
                type="button"
                className="text-accent underline"
                onClick={() => setStrike(defaultStrike(asset, direction, price))}
              >
                use a strike ~5% {direction === 'down' ? 'below' : 'above'}
              </button>
            </>
          ) : (
            'Current price unavailable'
          )}
        </p>
        <p className="text-small">
          Ends: <span className="figure">{expiry === null ? '…' : utc(expiry)}</span>
        </p>
        <button
          type="button"
          disabled={!connected || !signMessage || !strikeValid || busy || expiry === null}
          onClick={() => void request()}
          className="h-12 rounded-pill bg-accent px-6 font-semibold text-accent-ink disabled:opacity-50"
        >
          {busy ? 'Waiting for wallet and worker… (up to 30 s)' : 'Sign and request market'}
        </button>
        {!connected && <p className="text-small text-muted">Connect a wallet first (top right).</p>}
        {connected && !signMessage && (
          <p className="text-small text-danger">This wallet can’t sign messages.</p>
        )}
        {result && (
          <div role="status" className={result.ok ? 'text-safe' : 'text-danger'}>
            <p className="font-semibold">HTTP {result.status}</p>
            <pre className="figure mt-2 overflow-x-auto whitespace-pre-wrap text-small text-text">
              {JSON.stringify(result.body, null, 2)}
            </pre>
            {body?.pubkey && (
              <a
                className="text-accent underline"
                href={explorer(body.pubkey)}
                target="_blank"
                rel="noreferrer"
              >
                View market on Solana Explorer (devnet)
              </a>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-3 rounded-md border border-border bg-surface p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-h2 font-bold">Live markets (GET /markets)</h2>
          <button
            type="button"
            className="text-accent underline"
            onClick={() => void loadMarkets()}
          >
            Refresh
          </button>
        </div>
        {marketsError && <p className="text-danger">Couldn’t load markets: {marketsError}</p>}
        {markets?.length === 0 && <p className="text-muted">No live markets yet.</p>}
        <ul className="grid gap-2">
          {markets?.map((m) => (
            <li key={m.pubkey} className="figure text-small">
              {m.asset} {m.direction} ${m.strike} · ends {utc(m.endTs)} · seed ${m.seedUsdc} ·{' '}
              <a
                className="text-accent underline"
                href={explorer(m.pubkey)}
                target="_blank"
                rel="noreferrer"
              >
                {m.pubkey.slice(0, 6)}…
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
