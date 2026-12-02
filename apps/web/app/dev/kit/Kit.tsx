'use client';

import { type CoverLength, COVER_LENGTHS, basisGap, nextExpiry } from 'core';
import { type ReactNode, useState } from 'react';
import { AppNav, type NavKey } from '@/components/ui/AppNav';
import { Banner } from '@/components/ui/Banner';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { CushionMeter } from '@/components/ui/CushionMeter';
import { QuoteBreakdown, type QuoteState } from '@/components/ui/QuoteBreakdown';
import { type CoverStatus, StatusBadge } from '@/components/ui/StatusBadge';
import { ToastProvider, useToast } from '@/components/ui/Toast';
import { t } from '@/lib/copy';
import { formatTime, usdToBase } from '@/lib/format';
import { useNow } from '@/lib/useNow';

// 🧪 Temporary dev page: section titles and demo labels are plain text on purpose (not product copy).
const $ = usdToBase;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-border py-6">
      <h2 className="mb-4 font-heading text-h2 font-semibold">{title}</h2>
      <div className="grid gap-4">{children}</div>
    </section>
  );
}

const LENGTH_LABEL: Record<CoverLength, string> = {
  '5m': '5 min',
  '15m': '15 min',
  '1h': '1 hour',
  '4h': '4 hours',
  '24h': '24 hours',
  '7d': '7 days',
  '30d': '30 days',
};

function ToastButtons() {
  const toast = useToast();
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" size="sm" onClick={() => toast('Copied', 'info')}>
        Info toast
      </Button>
      <Button variant="secondary" size="sm" onClick={() => toast('Saved', 'success')}>
        Success toast
      </Button>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => toast("That didn't go through. No funds moved.", 'error')}
      >
        Error toast (8 s)
      </Button>
    </div>
  );
}

function KitBody() {
  const now = useNow();
  const [length, setLength] = useState<CoverLength>('1h');
  const [coverage, setCoverage] = useState<number>(100);
  const [sheet, setSheet] = useState<'none' | 'normal' | 'locked'>('none');
  const [nav, setNav] = useState<NavKey>('positions');

  if (now === null) return <p className="mt-6 text-muted">Loading…</p>;

  const quote = {
    costUsd: $('6.12'),
    feeUsd: $('0.12'),
    payoutUsd: $('100'),
    endTs: nextExpiry('1h', now),
    gap: basisGap({ strike: $('143.50'), liq: $('143.20'), side: 'long' }),
  };
  const quoteStates: QuoteState[] = [
    'loading',
    'ready',
    'refreshing',
    'expired',
    'unavailable',
    'opening',
  ];
  const statuses: CoverStatus[] = [
    'live',
    'touched',
    'ready',
    'redeemed',
    'expired',
    'resolving',
    'new',
  ];

  return (
    <div className="mt-6">
      <Section title="C-01 Button">
        <div className="flex flex-wrap items-start gap-3">
          <Button>Review cover</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="tertiary">Tertiary</Button>
          <Button variant="destructive">Disconnect</Button>
        </div>
        <div className="flex flex-wrap items-start gap-3">
          <Button loading loadingLabel={t('builder.opening', { s: '3' })}>
            Open market
          </Button>
          <Button disabledReason="Add about 0.01 SOL to pay network fees.">
            Confirm in wallet
          </Button>
          <Button size="sm" variant="secondary">
            Small (44 px)
          </Button>
        </div>
        <Button fullWidth>Full width (sticky action bar)</Button>
      </Section>

      <Section title="C-02 Chip (length picker with market status)">
        <ChipGroup
          label="Cover length"
          scroll
          value={length}
          onChange={setLength}
          options={COVER_LENGTHS.map((l, i) => ({
            value: l,
            label: LENGTH_LABEL[l],
            description: `ends ${formatTime(nextExpiry(l, now), { now })}`,
            status: i === 4 ? 'new' : i === 5 ? 'opening' : i === 6 ? 'disabled' : 'available',
          }))}
        />
        <p className="text-small text-muted">
          Ends {formatTime(nextExpiry(length, now), { now, withUtc: true })} · 24 hours = new market
          (dashed) · 7 days = opening · 30 days = disabled. Arrow keys move the selection.
        </p>
        <ChipGroup
          label="How much to cover"
          value={coverage}
          onChange={setCoverage}
          options={[50, 75, 100].map((c) => ({ value: c, label: `${c}%` }))}
        />
      </Section>

      <Section title="C-05 StatusBadge">
        <div className="flex flex-wrap gap-2">
          {statuses.map((s) => (
            <StatusBadge key={s} status={s} />
          ))}
        </div>
      </Section>

      <Section title="C-06 QuoteBreakdown (every state)">
        <div className="grid gap-4 lg:grid-cols-2">
          {quoteStates.map((state) => (
            <div key={state}>
              <p className="mb-1 text-label text-muted">{state}</p>
              <QuoteBreakdown
                state={state}
                quote={quote}
                now={now}
                nextRefreshIn={4}
                openingSecs={12}
              />
            </div>
          ))}
          <div>
            <p className="mb-1 text-label text-muted">ready · gap warning</p>
            <QuoteBreakdown
              state="ready"
              now={now}
              quote={{
                ...quote,
                gap: basisGap({ strike: $('148'), liq: $('143.20'), side: 'long' }),
              }}
            />
          </div>
        </div>
      </Section>

      <Section title="C-07 CushionMeter">
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <p className="mb-1 text-label text-muted">long · normal</p>
            <CushionMeter
              asset="SOL"
              side="long"
              price={$('150')}
              strike={$('143.50')}
              liq={$('143.20')}
            />
          </div>
          <div>
            <p className="mb-1 text-label text-muted">long · near (&lt; 2%, one pulse)</p>
            <CushionMeter
              asset="SOL"
              side="long"
              price={$('145.50')}
              strike={$('143.50')}
              liq={$('143.20')}
            />
          </div>
          <div>
            <p className="mb-1 text-label text-muted">long · touched</p>
            <CushionMeter
              asset="SOL"
              side="long"
              price={$('143.40')}
              strike={$('143.50')}
              liq={$('143.20')}
              status="touched"
            />
          </div>
          <div>
            <p className="mb-1 text-label text-muted">short · normal (mirrored)</p>
            <CushionMeter
              asset="ETH"
              side="short"
              price={$('3000')}
              strike={$('3150')}
              liq={$('3160')}
            />
          </div>
          <div>
            <p className="mb-1 text-label text-muted">BTC long · normal</p>
            <CushionMeter
              asset="BTC"
              side="long"
              price={$('90000')}
              strike={$('81400')}
              liq={$('81321')}
            />
          </div>
          <div>
            <p className="mb-1 text-label text-muted">no data</p>
            <CushionMeter asset="SOL" side="long" price={null} strike={$('143.50')} />
          </div>
        </div>
      </Section>

      <Section title="C-12 Banner">
        <Banner variant="offline">{t('banner.offline')}</Banner>
        <Banner variant="wrongNetwork">{t('banner.wrongNetwork', { cluster: 'devnet' })}</Banner>
        <Banner variant="buyingPaused">{t('banner.buyingPaused')}</Banner>
        <Banner variant="resolvingLate">{t('banner.resolvingLate')}</Banner>
      </Section>

      <Section title="C-11 Toast">
        <ToastButtons />
      </Section>

      <Section title="C-10 BottomSheet / Modal">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setSheet('normal')}>
            Open sheet
          </Button>
          <Button variant="secondary" onClick={() => setSheet('locked')}>
            Open non-dismissible sheet
          </Button>
        </div>
        <BottomSheet
          open={sheet === 'normal'}
          onClose={() => setSheet('none')}
          title="Review your cover"
        >
          <p className="text-muted">
            Close with ×, Esc, a tap outside, or a swipe down on the handle (phones).
          </p>
          <div className="mt-4">
            <Button fullWidth onClick={() => setSheet('none')}>
              Confirm in wallet
            </Button>
          </div>
        </BottomSheet>
        <BottomSheet
          open={sheet === 'locked'}
          onClose={() => setSheet('none')}
          title="Waiting for your wallet…"
          dismissible={false}
        >
          <p className="text-muted">
            Like S-05 while the wallet is open: ×, Esc and outside taps are blocked.
          </p>
          <div className="mt-4">
            <Button fullWidth variant="secondary" onClick={() => setSheet('none')}>
              Simulate wallet returned
            </Button>
          </div>
        </BottomSheet>
      </Section>

      <Section title="C-15 TabBar / TopBar (preview; becomes a fixed bottom bar in the app below 768 px)">
        <div className="flex flex-wrap gap-2">
          {(['positions', 'covers', 'stats', 'more'] as NavKey[]).map((k) => (
            <Button
              key={k}
              size="sm"
              variant={k === nav ? 'secondary' : 'tertiary'}
              onClick={() => setNav(k)}
            >
              Active: {k}
            </Button>
          ))}
        </div>
        <div className="rounded-md border border-border">
          <AppNav active={nav} preview />
        </div>
      </Section>
    </div>
  );
}

export function Kit() {
  return (
    <ToastProvider>
      <KitBody />
    </ToastProvider>
  );
}
