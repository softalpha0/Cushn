'use client';

import { useWallet } from '@solana/wallet-adapter-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { t } from '@/lib/copy';
import { WorkerError, fetchAlertStatus, telegramLink, telegramUnlink } from '@/lib/worker';

type Busy = 'idle' | 'linking' | 'waiting' | 'unlinking';

/** User-facing text for a failed link/unlink (DESIGN S-12: E-01 / E-12 / error.generic). */
export function alertErrorText(e: unknown): string {
  if (e instanceof WorkerError) {
    if (e.code === 'RATE_LIMITED') return t('error.E-12', { s: String(e.retryAfter ?? 30) });
    if (e.code === 'ALERTS_UNAVAILABLE') return t('settings.unavailable');
    return t('error.generic');
  }
  if (e instanceof Error && /reject|cancel|denied/i.test(e.message)) return t('error.E-01');
  return t('error.generic');
}

/** S-12 Settings: Telegram alerts (Feature 20) and a link to How it works. */
export function SettingsScreen() {
  const { publicKey, signMessage } = useWallet();
  const wallet = publicKey?.toBase58() ?? null;
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<Busy>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const status = useQuery({
    queryKey: ['alertStatus', wallet],
    queryFn: () => fetchAlertStatus(wallet!),
    enabled: wallet !== null,
    // While the trader is in Telegram, check every 3 s so "on" shows when they come back.
    refetchInterval: busy === 'waiting' ? 3_000 : false,
  });
  const linked = status.data?.linked ?? false;
  if (busy === 'waiting' && linked) setBusy('idle');

  async function link() {
    if (!wallet || !signMessage) return;
    setMessage(null);
    setBusy('linking');
    try {
      const deepLink = await telegramLink(wallet, signMessage);
      setBusy('waiting');
      // Opens the Telegram app (or t.me in the browser) on the Cushn bot with the one-time code.
      window.location.assign(deepLink);
    } catch (e) {
      setBusy('idle');
      setMessage(alertErrorText(e));
    }
  }

  async function unlink() {
    if (!wallet || !signMessage) return;
    setMessage(null);
    setBusy('unlinking');
    try {
      await telegramUnlink(wallet, signMessage);
      await queryClient.invalidateQueries({ queryKey: ['alertStatus', wallet] });
      setMessage(t('settings.unlinked'));
    } catch (e) {
      setMessage(alertErrorText(e));
    } finally {
      setBusy('idle');
    }
  }

  const unavailable = status.data && !status.data.enabled;
  return (
    <div className="grid gap-6">
      <h1 className="font-heading text-h1 font-bold">{t('settings.title')}</h1>
      <section className="grid gap-3 rounded-md border border-border bg-surface p-4">
        <h2 className="font-heading text-h2 font-bold">{t('settings.telegramTitle')}</h2>
        <p className="text-muted">{t('settings.telegramHint')}</p>
        {status.isPending && wallet && (
          <span className="inline-block h-12 w-full animate-pulse rounded-pill bg-surface-2" />
        )}
        {(unavailable || (status.isError && !status.data)) && (
          <p className="text-muted">{t('settings.unavailable')}</p>
        )}
        {status.data?.enabled && linked && (
          <>
            <p className="text-safe">{t('settings.linked')}</p>
            <Button
              variant="secondary"
              fullWidth
              loading={busy === 'unlinking'}
              onClick={() => void unlink()}
            >
              {t('settings.unlinkTelegram')}
            </Button>
          </>
        )}
        {status.data?.enabled && !linked && (
          <>
            <Button fullWidth loading={busy === 'linking'} onClick={() => void link()}>
              {t('settings.linkTelegram')}
            </Button>
            {busy === 'waiting' && <p className="text-small text-muted">{t('settings.waiting')}</p>}
          </>
        )}
        {message && (
          <p role="status" className="text-small">
            {message}
          </p>
        )}
      </section>
      <Link
        href="/back"
        className="inline-flex min-h-11 items-center text-accent underline underline-offset-4"
      >
        {t('settings.back')}
      </Link>
      <Link
        href="/how-it-works"
        className="inline-flex min-h-11 items-center text-accent underline underline-offset-4"
      >
        {t('settings.howItWorks')}
      </Link>
    </div>
  );
}
