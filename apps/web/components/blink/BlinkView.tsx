'use client';

import { useWallet } from '@solana/wallet-adapter-react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useConnectSheet } from '@/components/wallet/walletContext';
import { checkSignature, explorerTx, signAndSend } from '@/lib/buy';
import { t } from '@/lib/copy';

/**
 * S-14 Blink card (Feature 22, F-20, TDD §13.5b). Cushn shows its own Solana Action at
 * /blink/<market>, so a shared link works on any phone without a third-party Blink viewer
 * (dial.to was down during the Feature 22 test). It reads GET /api/actions/cover/<market> and
 * buys through POST on the same Action, so the real Action endpoint is used end to end. The
 * wallet only signs; we send to the markets cluster ourselves, like the app's own buy (§12).
 */

interface ActionParam {
  type: string;
  name: string;
  label?: string;
  required?: boolean;
  min?: number;
  max?: number;
  options?: { label: string; value: string; selected?: boolean }[];
}
interface LinkedAction {
  type: string;
  label: string;
  href: string;
  parameters?: ActionParam[];
}
export interface ActionCard {
  type: 'action';
  icon: string;
  title: string;
  description: string;
  label: string;
  disabled?: boolean;
  error?: { message: string };
  links?: { actions: LinkedAction[] };
}

/** Put the form values into the Action's href template ({size}, {custom}, {accept}). */
export function fillHref(href: string, values: Record<string, string>): string {
  return href.replace(/\{(\w+)\}/g, (_, name: string) => encodeURIComponent(values[name] ?? ''));
}

const initialValues = (a?: LinkedAction): Record<string, string> =>
  Object.fromEntries(
    (a?.parameters ?? []).map((p) => [
      p.name,
      p.type === 'radio' ? (p.options?.find((o) => o.selected)?.value ?? '') : '',
    ]),
  );

type Phase =
  | { kind: 'idle' }
  | { kind: 'busy'; label: string }
  | { kind: 'error'; message: string }
  | { kind: 'done'; message: string; signature: string }
  | { kind: 'slow'; signature: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function BlinkView({ market }: { market: string }) {
  const { publicKey, signTransaction } = useWallet();
  const openConnect = useConnectSheet();
  const card = useQuery({
    queryKey: ['blink', market],
    queryFn: async () => {
      const r = await fetch(`/api/actions/cover/${market}`);
      const body = (await r.json().catch(() => null)) as (ActionCard & { message?: string }) | null;
      if (!r.ok || !body?.title) throw new Error(body?.message ?? t('blink.loadFailed'));
      return body;
    },
  });
  const action = card.data?.links?.actions[0];
  const [edited, setEdited] = useState<Record<string, string> | null>(null);
  const values = edited ?? initialValues(action);
  const set = (name: string, v: string) => setEdited({ ...values, [name]: v });
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });

  const buy = async () => {
    if (!action) return;
    if (!publicKey || !signTransaction) {
      openConnect();
      return;
    }
    setPhase({ kind: 'busy', label: t('blink.preparing') });
    try {
      const r = await fetch(fillHref(action.href, values), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ account: publicKey.toBase58() }),
      });
      const body = (await r.json().catch(() => null)) as {
        transaction?: string;
        message?: string;
      } | null;
      if (!r.ok || !body?.transaction) {
        setPhase({ kind: 'error', message: body?.message ?? t('blink.failed') });
        return;
      }
      setPhase({ kind: 'busy', label: t('blink.signing') });
      const signature = await signAndSend(body.transaction, signTransaction);
      setPhase({ kind: 'busy', label: t('tx.pending') });
      for (let i = 0; i < 30; i++) {
        const st = await checkSignature(signature);
        if (st === 'success') {
          setPhase({ kind: 'done', message: body.message ?? '', signature });
          void card.refetch(); // new costs after this buy
          setEdited(null);
          return;
        }
        if (st === 'failure') {
          setPhase({ kind: 'error', message: t('tx.fail') });
          return;
        }
        await sleep(2_000);
      }
      setPhase({ kind: 'slow', signature });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setPhase({
        kind: 'error',
        message: /reject|cancel|denied/i.test(msg) ? t('blink.cancelled') : t('blink.failed'),
      });
    }
  };

  if (card.isLoading)
    return <div className="h-80 animate-pulse rounded-md bg-surface" aria-hidden="true" />;
  if (card.isError || !card.data)
    return (
      <div className="grid gap-3">
        <p className="text-muted">
          {card.error instanceof Error ? card.error.message : t('blink.loadFailed')}
        </p>
        <Button variant="secondary" onClick={() => void card.refetch()}>
          {t('common.retry')}
        </Button>
      </div>
    );

  const c = card.data;
  const accepted = values.accept === 'yes';
  return (
    <article className="mx-auto grid w-full max-w-xl min-w-0 gap-5 rounded-md border border-border bg-surface p-4">
      <header className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- the Action's own icon URL */}
        <img src={c.icon} alt="" width={48} height={48} className="size-12 rounded-sm" />
        <div className="min-w-0">
          <p className="text-small text-faint">{t('blink.kicker')}</p>
          <h1 className="font-heading text-h2 font-bold">{c.title}</h1>
        </div>
      </header>
      <p className="text-small text-muted">{c.description}</p>

      {c.disabled || !action ? (
        <p className="text-warn" role="status">
          {c.error?.message ?? t('blink.closed')}
        </p>
      ) : phase.kind === 'done' ? (
        <div className="grid gap-3" role="status">
          <p className="text-safe">{phase.message}</p>
          <Link
            href={`/covers/${market}`}
            className="inline-flex h-12 items-center justify-center rounded-pill bg-accent px-6 font-semibold text-accent-ink"
          >
            {t('tx.viewCover')}
          </Link>
          <a
            href={explorerTx(phase.signature)}
            target="_blank"
            rel="noreferrer"
            className="text-small text-accent underline"
          >
            {t('common.viewExplorer')} ↗
          </a>
        </div>
      ) : (
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void buy();
          }}
        >
          {action.parameters?.map((p) =>
            p.type === 'radio' ? (
              <fieldset key={p.name} className="grid gap-2">
                <legend className="mb-1 text-small text-muted">{p.label}</legend>
                {p.options?.map((o) => (
                  <label
                    key={o.value}
                    className="flex min-h-11 items-center gap-3 rounded-sm border border-border px-3"
                  >
                    <input
                      type="radio"
                      name={p.name}
                      value={o.value}
                      checked={values[p.name] === o.value}
                      onChange={() => set(p.name, o.value)}
                      className="size-5 accent-[var(--color-accent)]"
                    />
                    <span className="figure">{o.label}</span>
                  </label>
                ))}
              </fieldset>
            ) : p.type === 'number' ? (
              values.size === 'custom' ? (
                <label key={p.name} className="grid gap-1">
                  <span className="text-small text-muted">{p.label}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={p.min}
                    max={p.max}
                    step={1}
                    value={values[p.name] ?? ''}
                    onChange={(e) => set(p.name, e.target.value)}
                    className="figure h-12 rounded-sm border border-border bg-bg px-3"
                  />
                </label>
              ) : null
            ) : p.type === 'checkbox' ? (
              <label key={p.name} className="flex min-h-11 items-start gap-3">
                <input
                  type="checkbox"
                  checked={values[p.name] === 'yes'}
                  onChange={(e) => set(p.name, e.target.checked ? 'yes' : '')}
                  className="mt-1 size-5 shrink-0 accent-[var(--color-accent)]"
                />
                <span className="text-small">
                  {t('blink.acceptLabel')}{' '}
                  <Link href="/how-it-works" className="text-accent underline">
                    {t('blink.howItWorks')}
                  </Link>
                </span>
              </label>
            ) : null,
          )}

          {phase.kind === 'error' && (
            <p className="text-danger" role="alert">
              {phase.message}
            </p>
          )}
          {phase.kind === 'slow' && (
            <p className="text-muted" role="status">
              {t('tx.slow')}{' '}
              <a
                href={explorerTx(phase.signature)}
                target="_blank"
                rel="noreferrer"
                className="text-accent underline"
              >
                {t('common.viewExplorer')} ↗
              </a>
            </p>
          )}

          <Button
            type="submit"
            fullWidth
            loading={phase.kind === 'busy'}
            loadingLabel={phase.kind === 'busy' ? phase.label : undefined}
            disabledReason={publicKey && !accepted ? t('blink.tickFirst') : undefined}
          >
            {publicKey ? action.label : t('blink.connect')}
          </Button>
        </form>
      )}
    </article>
  );
}
