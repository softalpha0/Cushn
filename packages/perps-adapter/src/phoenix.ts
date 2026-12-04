import {
  buildSubaccountMarginInputsFromSnapshot,
  createMarginCalculator,
  priceUsdToTicksWithMarketParams,
  spotCollateralParamsFromAssets,
} from '@ellipsis-labs/rise';
import type { Asset } from 'core';
import { type PerpPosition, usdToBase } from './types';

/**
 * Phoenix adapter (TDD §13.2a, D-10). Public reads only, no auth.
 *
 * Data comes from Phoenix's public HTTP API; liquidation prices come from the Rise SDK's
 * margin maths ("Hawkeye-compatible", per the SDK). We fetch the data ourselves because the
 * SDK 0.11.1's built-in loaders expect older response shapes than the live API returns
 * (found Dec 2): /v1/view/exchange/markets is a flat list, and getMarket() isn't wrapped.
 * Market params are converted as in Phoenix's docs (sdk/margin.md, "paramsFromExchangeCache").
 */
export const PHOENIX_API = 'https://perp-api.phoenix.trade';

const SUPPORTED: Record<string, Asset> = { SOL: 'SOL', ETH: 'ETH', BTC: 'BTC' };
/** Markets needed to value spot collateral (native SOL, cbBTC) even with no position in them. */
const COLLATERAL_PRICING = ['SOL', 'BTC'];

interface ViewMarket {
  symbol: string;
  assetId: number;
  tickSize: number;
  baseLotsDecimals: number;
  isolatedOnly: boolean;
  leverageTiers: {
    maxLeverage: number;
    maxSizeBaseLots: number | string;
    limitOrderRiskFactor: number;
    limitOrderRiskFactorBps?: number;
  }[];
  riskFactors: Record<string, number | undefined>;
}
interface SnapshotPosition {
  symbol: string;
  basePositionLots: string;
  entryPriceUsd: string;
}
interface SnapshotSubaccount {
  subaccountIndex: number;
  collateral: string;
  positions: SnapshotPosition[];
  [key: string]: unknown;
}
interface TraderState {
  authority: string;
  snapshot: { subaccounts: SnapshotSubaccount[] };
}

type Fetch = (url: string) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

const bps = (v: number | undefined, fallback: number | undefined) => String(v ?? fallback ?? 0);

/** Phoenix docs conversion: exchange-view market → margin MarketParams. */
export function toMarketParams(m: ViewMarket, markUsd: number, indexUsd: number | null) {
  const units = { tickSize: m.tickSize, baseLotsDecimals: m.baseLotsDecimals };
  const rf = m.riskFactors;
  return {
    symbol: m.symbol,
    assetId: m.assetId,
    markPriceTicks: priceUsdToTicksWithMarketParams(markUsd, units).toString(),
    ...(indexUsd == null
      ? {}
      : { indexPriceTicks: priceUsdToTicksWithMarketParams(indexUsd, units).toString() }),
    tickSize: String(m.tickSize),
    baseLotDecimals: m.baseLotsDecimals,
    leverageTiers: m.leverageTiers.map((t) => ({
      upperBoundSize: String(t.maxSizeBaseLots),
      maxLeverage: String(t.maxLeverage),
      limitOrderRiskFactorBps: bps(t.limitOrderRiskFactorBps, t.limitOrderRiskFactor),
    })),
    riskFactors: {
      maintenanceMarginFactorBps: bps(rf.maintenanceBps, rf.maintenance),
      backstopMarginFactorBps: bps(rf.backstopBps, rf.backstop),
      highRiskMarginFactorBps: bps(rf.highRiskBps, rf.highRisk),
    },
    cancelOrderRiskFactorBps: bps(rf.cancelOrderBps, rf.cancelOrder),
    upnlRiskFactor: bps(rf.upnlBps, rf.upnl),
    upnlRiskFactorForWithdrawals: bps(rf.upnlForWithdrawalsBps, rf.upnlForWithdrawals),
    isolatedOnly: m.isolatedOnly,
  };
}

/** Read a wallet's Phoenix positions (SOL / ETH / BTC only, BR-01). */
export async function getPhoenixPositions(
  authority: string,
  opts: { fetch?: Fetch; apiUrl?: string } = {},
): Promise<PerpPosition[]> {
  const fetcher = opts.fetch ?? (fetch as unknown as Fetch);
  const api = opts.apiUrl ?? PHOENIX_API;
  const get = async <T>(path: string): Promise<T> => {
    const res = await fetcher(api + path);
    if (res.status === 404) throw Object.assign(new Error('not found'), { status: 404 });
    if (!res.ok) throw new Error(`Phoenix ${path} → HTTP ${res.status}`);
    return (await res.json()) as T;
  };

  let state: TraderState;
  try {
    state = await get<TraderState>(
      `/v1/trader/state/${encodeURIComponent(authority)}?traderPdaIndex=0`,
    );
  } catch (err) {
    if ((err as { status?: number }).status === 404) return []; // never used Phoenix
    throw err;
  }
  const subaccounts = (state.snapshot?.subaccounts ?? []).filter((s) =>
    s.positions.some((p) => SUPPORTED[p.symbol] && BigInt(p.basePositionLots) !== 0n),
  );
  if (subaccounts.length === 0) return [];

  // Liquidation prices are computed for isolated subaccounts (index > 0) and for a cross account
  // holding a single position: then its liquidation depends only on that position and the
  // account's cash, like an isolated one (BR-01, changed Dec 3). A cross account with several
  // positions liquidates on all of them together, so it gets no per-position price (manual cover).
  // Markets priced: those of isolated positions, supported cross positions (for display), and
  // collateral pricing. One stats call each.
  const symbols = [
    ...new Set(
      subaccounts
        .flatMap((s) =>
          s.positions
            .filter((p) => s.subaccountIndex > 0 || SUPPORTED[p.symbol])
            .map((p) => p.symbol),
        )
        .concat(COLLATERAL_PRICING),
    ),
  ];
  const [markets, assets] = await Promise.all([
    get<ViewMarket[]>('/v1/view/exchange/markets'),
    get<unknown>('/v1/collateral/assets').catch(() => ({ assets: [] })),
  ]);
  const prices = new Map<string, { mark: number; index: number | null }>();
  await Promise.all(
    symbols.map(async (s) => {
      const st = await get<{ mark_price: number; oracle_price?: number }>(
        `/v1/market/${encodeURIComponent(s)}/stats/latest`,
      );
      prices.set(s, { mark: st.mark_price, index: st.oracle_price ?? null });
    }),
  );
  const params = markets
    .filter((m) => prices.has(m.symbol))
    .map((m) => toMarketParams(m, prices.get(m.symbol)!.mark, prices.get(m.symbol)!.index));
  let spot: ReturnType<typeof spotCollateralParamsFromAssets> = [];
  try {
    spot = spotCollateralParamsFromAssets(
      assets as Parameters<typeof spotCollateralParamsFromAssets>[0],
      new Map(markets.map((m) => [m.assetId, String(m.symbol)])),
    );
  } catch {
    spot = []; // quote-only collateral still computes correctly
  }
  const calculator = createMarginCalculator(params as never, spot);
  const lotsDecimals = new Map(markets.map((m) => [m.symbol, m.baseLotsDecimals]));

  const out: PerpPosition[] = [];
  for (const sub of subaccounts) {
    const isolated = sub.subaccountIndex > 0; // index 0 = cross account (Phoenix Accounts docs)
    // Every open position counts here, including markets Cushn doesn't cover (e.g. IBM).
    const singleCross =
      !isolated && sub.positions.filter((p) => BigInt(p.basePositionLots) !== 0n).length === 1;
    const liq =
      isolated || singleCross
        ? calculator.computeSubaccountLiquidationPricesFromInputs(
            buildSubaccountMarginInputsFromSnapshot(sub as never),
          )
        : { positions: [] as { symbol: string; liquidationPriceUsd: number | null }[] };
    const marginUsd = BigInt(sub.collateral); // quote collateral, already 6 dp
    for (const p of sub.positions) {
      const asset = SUPPORTED[p.symbol];
      const lots = BigInt(p.basePositionLots);
      if (!asset || lots === 0n) continue;
      const dec = lotsDecimals.get(p.symbol) ?? 0;
      const absLots = lots < 0n ? -lots : lots;
      const size = (Number(absLots) / 10 ** dec).toString();
      const mark = usdToBase(prices.get(p.symbol)!.mark);
      const sizeUsd = (absLots * mark) / 10n ** BigInt(dec);
      const liqUsd = liq.positions.find((x) => x.symbol === p.symbol)?.liquidationPriceUsd ?? null;
      out.push({
        id: `phoenix:${sub.subaccountIndex}:${p.symbol}`,
        venue: 'phoenix',
        asset,
        side: lots > 0n ? 'long' : 'short',
        size,
        sizeUsd,
        entryPrice: usdToBase(p.entryPriceUsd),
        markPrice: mark,
        marginUsd,
        leverage: marginUsd > 0n ? Math.round((Number(sizeUsd) / Number(marginUsd)) * 10) / 10 : 0,
        liquidationPrice: liqUsd === null ? null : usdToBase(liqUsd),
        liquidationSource: liqUsd === null ? null : 'venue',
        marginMode: isolated ? 'isolated' : 'cross',
        coverable: (isolated || singleCross) && liqUsd !== null,
      });
    }
  }
  return out;
}
