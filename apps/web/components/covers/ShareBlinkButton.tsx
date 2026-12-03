'use client';

import { Share2 } from 'lucide-react';
import { useState } from 'react';
import { blinkShareUrl } from '@/lib/blink';
import { t } from '@/lib/copy';

const cluster = (process.env.NEXT_PUBLIC_MARKETS_CLUSTER ?? 'devnet') as 'devnet' | 'mainnet-beta';

/**
 * S-08 "Share as Blink" (Feature 22, F-20): shares a link that shows a "Buy cover" card for this
 * market in a Solana wallet. Uses the phone's share sheet when there is one, else copies.
 */
export function ShareBlinkButton({ market }: { market: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const url = () => blinkShareUrl(window.location.origin, market, cluster);

  const share = async () => {
    const link = url();
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ url: link });
        return;
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return; // the trader closed the sheet
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      setState('copied');
    } catch {
      setState('failed');
    }
  };

  return (
    <div className="grid gap-1">
      <button
        type="button"
        onClick={share}
        className="inline-flex h-12 items-center justify-center gap-2 rounded-pill border border-border px-6 font-semibold"
      >
        <Share2 aria-hidden="true" className="size-5" />
        {t('cover.shareBlink')}
      </button>
      <p className="text-small text-muted" role="status">
        {state === 'copied'
          ? t('cover.shareBlinkCopied')
          : state === 'failed'
            ? t('cover.shareBlinkFailed', { url: url() })
            : t('cover.shareBlinkHint')}
      </p>
    </div>
  );
}
