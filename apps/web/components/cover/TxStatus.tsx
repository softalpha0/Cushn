'use client';

import { CircleCheck, CircleX, LoaderCircle } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { t } from '@/lib/copy';
import { type TxState, explorerTx } from '@/lib/buy';

/**
 * S-06 Transaction status (C-17): full-screen overlay. Pending can't be closed (until 60 s →
 * "slow"). Focus moves to the heading on every state change (A11y).
 */
export function TxStatus(p: {
  state: TxState;
  signature: string | null;
  successText: string;
  onDone: () => void;
  /** S-06 success (buy): "View cover" → S-08. */
  onViewCover?: () => void;
  /** S-06 success (redeem): "View proof" → S-09. */
  onViewProof?: () => void;
  onRetry: () => void;
  onCheckAgain: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), [p.state]);
  const text =
    p.state === 'pending'
      ? t('tx.pending')
      : p.state === 'success'
        ? p.successText
        : p.state === 'failure'
          ? t('tx.fail')
          : t('tx.slow');
  const Icon = p.state === 'success' ? CircleCheck : p.state === 'failure' ? CircleX : LoaderCircle;
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center bg-bg px-6"
    >
      <div className="grid w-full max-w-sm justify-items-center gap-6 text-center">
        <Icon
          aria-hidden="true"
          className={`size-14 ${p.state === 'success' ? 'text-safe' : p.state === 'failure' ? 'text-danger' : 'animate-spin text-accent'}`}
          strokeWidth={1.5}
        />
        <h1
          ref={heading}
          tabIndex={-1}
          aria-live="assertive"
          className="font-heading text-h2 font-bold outline-none"
        >
          {text}
        </h1>
        {p.signature && (
          <a
            href={explorerTx(p.signature)}
            target="_blank"
            rel="noreferrer"
            className="text-accent underline"
          >
            {t('common.viewExplorer')}
          </a>
        )}
        <div className="grid w-full gap-3">
          {p.state === 'success' && (
            <>
              {p.onViewCover && (
                <Button fullWidth onClick={p.onViewCover}>
                  {t('tx.viewCover')}
                </Button>
              )}
              {p.onViewProof && (
                <Button fullWidth onClick={p.onViewProof}>
                  {t('tx.viewProof')}
                </Button>
              )}
              <Button
                fullWidth
                variant={p.onViewCover || p.onViewProof ? 'secondary' : 'primary'}
                onClick={p.onDone}
              >
                {t('tx.done')}
              </Button>
            </>
          )}
          {p.state === 'failure' && (
            <>
              <Button fullWidth onClick={p.onRetry}>
                {t('tx.tryAgain')}
              </Button>
              <Button fullWidth variant="secondary" onClick={p.onDone}>
                {t('common.back')}
              </Button>
            </>
          )}
          {p.state === 'timeout' && (
            <>
              <Button fullWidth onClick={p.onCheckAgain}>
                {t('tx.checkAgain')}
              </Button>
              <Button fullWidth variant="secondary" onClick={p.onDone}>
                {t('tx.done')}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
