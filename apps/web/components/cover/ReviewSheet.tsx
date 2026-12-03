'use client';

import type { Asset } from 'core';
import { type ReactNode, useState } from 'react';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { t } from '@/lib/copy';
import { formatPrice, formatTime, formatUsd } from '@/lib/format';
import { RisksList } from './RisksList';

/**
 * S-05 Review & confirm (C-18). First purchase: confirm stays disabled until the disclosure box
 * is ticked (F-17, AC-18). Can't be closed while the wallet is open; confirm is single-shot.
 */
export function ReviewSheet(p: {
  open: boolean;
  onClose: () => void;
  asset: Asset;
  strike: bigint;
  endTs: number;
  now: number;
  costRaw: bigint;
  payoutRaw: bigint;
  feeLamports: number | null;
  firstTime: boolean;
  waitingWallet: boolean;
  error: string | null;
  /** E-02 / E-04: confirm stays disabled while the balance is short. */
  blocked: boolean;
  /** Shown under the error, e.g. devnet "Get test USDC" (Feature 24). */
  errorAction?: ReactNode;
  onConfirm: () => void;
}) {
  const [ticked, setTicked] = useState(false);
  const [showRisks, setShowRisks] = useState(false);
  const canConfirm = (!p.firstTime || ticked) && !p.waitingWallet && !p.blocked;
  const time = formatTime(p.endTs, { now: p.now, withUtc: true });

  return (
    <BottomSheet
      open={p.open}
      onClose={p.onClose}
      title={t('review.title')}
      dismissible={!p.waitingWallet}
    >
      <div className="grid gap-4">
        <p className="text-body">
          {t('review.question', { asset: p.asset, strike: formatPrice(p.asset, p.strike), time })}
        </p>
        <dl className="grid gap-1">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-muted">{t('builder.youPay')}</dt>
            <dd className="figure text-figure-lg font-semibold">{formatUsd(p.costRaw)} USDC</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-muted">{t('builder.paidIfHit')}</dt>
            <dd className="figure">{formatUsd(p.payoutRaw)} USDC</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-muted">{t('review.networkFee')}</dt>
            <dd className="figure">
              {p.feeLamports === null ? '…' : `~${(p.feeLamports / 1e9).toFixed(5)} SOL`}
            </dd>
          </div>
        </dl>
        <p className="text-small text-muted">{t('review.payoutNote')}</p>

        {p.firstTime && (
          <div className="grid gap-2 rounded-md border border-border p-3">
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 size-5 shrink-0 accent-[var(--color-accent)]"
                checked={ticked}
                onChange={(e) => setTicked(e.target.checked)}
              />
              <span className="text-small">{t('review.disclosureCheck')}</span>
            </label>
            <button
              type="button"
              className="h-11 text-left text-small text-accent underline"
              aria-expanded={showRisks}
              onClick={() => setShowRisks((v) => !v)}
            >
              {t('review.readRisks')}
            </button>
            {showRisks && <RisksList />}
          </div>
        )}

        {p.error && (
          <p role="alert" className="text-small text-danger">
            {p.error}
          </p>
        )}
        {p.error && p.errorAction}

        <Button
          fullWidth
          loading={p.waitingWallet}
          loadingLabel={t('review.waitingWallet')}
          disabled={!canConfirm}
          onClick={p.onConfirm}
        >
          {t('review.confirm')}
        </Button>
      </div>
    </BottomSheet>
  );
}
