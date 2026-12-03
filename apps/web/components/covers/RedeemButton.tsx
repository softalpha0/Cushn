'use client';

import { useWallet } from '@solana/wallet-adapter-react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { TxStatus } from '@/components/cover/TxStatus';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { type TxState, checkSignature, nowMs, signAndSend } from '@/lib/buy';
import { t } from '@/lib/copy';
import { formatUsd } from '@/lib/format';
import { useOffline } from '@/lib/useOffline';

/**
 * Redeem a winning cover (F-07, AC-09): server builds the claim-winnings tx, the wallet signs,
 * the app sends it, S-06 shows the result. One tap = one request (the button stays busy).
 */
export function RedeemButton({ market, amountRaw }: { market: string; amountRaw: bigint }) {
  const { publicKey, signTransaction } = useWallet();
  const queryClient = useQueryClient();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const offline = useOffline();
  const [tx, setTx] = useState<{
    state: TxState;
    signature: string;
    sentAt: number;
    payout: string;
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
          void queryClient.invalidateQueries({ queryKey: ['covers'] });
        } else if (nowMs() - sentAt > 60_000) {
          setTx((cur) => (cur ? { ...cur, state: 'timeout' } : cur));
        }
      } catch {
        /* try again next tick */
      }
    }, 2_000);
    return () => clearInterval(id);
  }, [pendingSig, tx, queryClient]);

  async function redeem() {
    if (!publicKey || !signTransaction || busy) return;
    setBusy(true);
    try {
      const res = await fetch('/api/redeem-tx', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ market, wallet: publicKey.toBase58() }),
      });
      const body = (await res.json()) as {
        tx?: string;
        payoutRaw?: string;
        error?: { message: string };
      };
      if (!res.ok || !body.tx) {
        toast(body.error?.message ?? t('error.generic'), 'error');
        return;
      }
      const signature = await signAndSend(body.tx, signTransaction);
      setTx({
        state: 'pending',
        signature,
        sentAt: nowMs(),
        payout: formatUsd(BigInt(body.payoutRaw ?? amountRaw.toString())),
      });
    } catch (e) {
      const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e);
      toast(
        /reject|cancel|denied|declined/i.test(msg) ? t('error.E-01') : t('error.E-07'),
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        fullWidth
        loading={busy}
        disabledReason={offline ? t('offline.disabled') : undefined}
        onClick={() => void redeem()}
      >
        {t('covers.redeem', { amount: formatUsd(amountRaw) })}
      </Button>
      {tx && (
        <TxStatus
          state={tx.state}
          signature={tx.signature}
          successText={t('tx.successRedeem', { amount: tx.payout })}
          onDone={() => {
            setTx(null);
            router.push('/covers');
          }}
          onViewProof={() => {
            setTx(null);
            router.push(`/proof/${market}`);
          }}
          onRetry={() => setTx(null)}
          onCheckAgain={() =>
            setTx((cur) => (cur ? { ...cur, state: 'pending', sentAt: nowMs() } : cur))
          }
        />
      )}
    </>
  );
}
