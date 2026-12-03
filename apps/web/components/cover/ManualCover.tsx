'use client';

import { useQuery } from '@tanstack/react-query';
import { ASSETS, type Asset, type Side } from 'core';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { coverHref } from '@/lib/cover';
import { t } from '@/lib/copy';
import { formatPrice } from '@/lib/format';
import { type ManualError, type ManualInput, validateManual } from '@/lib/manual';

/** A-33: keep what the trader typed when they come back from the builder. */
const STORE_KEY = 'cushn.manual.v1';
const EMPTY: ManualInput = { asset: '', side: '', liq: '', margin: '' };
type Field = keyof ManualInput;
const FIELDS: Field[] = ['asset', 'side', 'liq', 'margin'];

function load(): ManualInput {
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<ManualInput>) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

/** S-11 Manual cover: asset, side, liquidation price, margin → S-04 builder (UF-03, F-15). */
export function ManualCover() {
  const router = useRouter();
  // Only rendered after the wallet gate on the client (AppShell), so reading storage here is safe.
  const [input, setInput] = useState<ManualInput>(() =>
    typeof window === 'undefined' ? EMPTY : load(),
  );
  /** Fields the trader has left (blur) or tried to submit: only those show errors. */
  const [touched, setTouched] = useState<Set<Field>>(new Set());
  const refs = useRef<Partial<Record<Field, HTMLElement | null>>>({});

  useEffect(() => {
    try {
      sessionStorage.setItem(STORE_KEY, JSON.stringify(input));
    } catch {
      // private mode: nothing to keep
    }
  }, [input]);

  const prices = useQuery({
    queryKey: ['prices'],
    queryFn: async () => {
      const r = await fetch('/api/prices');
      if (!r.ok) throw new Error('prices');
      return (await r.json()) as Record<string, string>;
    },
    refetchInterval: 5_000,
  });
  const asset = input.asset || null;
  const price = asset && prices.data?.[asset] ? BigInt(prices.data[asset]) : null;
  const { errors, values } = validateManual(input, price);

  const errorFor = (f: Field): ManualError | undefined =>
    touched.has(f) ? errors.find((e) => e.field === f) : undefined;
  const text = (e: ManualError) =>
    e.key === 'manual.errorLiqSide' && price !== null && asset
      ? t(e.key, {
          side: input.side,
          dir: t(input.side === 'long' ? 'manual.below' : 'manual.above'),
          price: formatPrice(asset, price),
        })
      : t(e.key);
  const set = (patch: Partial<ManualInput>) => setInput((v) => ({ ...v, ...patch }));
  const blur = (f: Field) => setTouched((s) => new Set(s).add(f));

  function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(new Set(FIELDS));
    if (!values) {
      const first = FIELDS.find((f) => errors.some((x) => x.field === f));
      if (first) refs.current[first]?.focus();
      return;
    }
    router.push(coverHref({ ...values, leverage: null, venue: 'manual' }));
  }

  const fieldError = (f: Field) => {
    const e = errorFor(f);
    return e ? (
      <p id={`manual-${f}-error`} className="text-small text-danger">
        {text(e)}
      </p>
    ) : null;
  };
  const inputClass =
    'figure h-12 w-full rounded-sm border border-border bg-surface pl-7 pr-3 text-body outline-none focus:border-accent aria-invalid:border-danger';

  return (
    <form noValidate onSubmit={submit} className="mx-auto grid w-full max-w-[480px] min-w-0 gap-6">
      <div>
        <Link href="/positions" className="inline-flex h-11 items-center gap-2 text-muted">
          <ArrowLeft aria-hidden="true" className="size-5" />
          {t('common.back')}
        </Link>
        <h1 className="mt-2 font-heading text-h1 font-bold">{t('manual.title')}</h1>
      </div>

      <div
        className="grid gap-2"
        ref={(el) => void (refs.current.asset = el?.querySelector('button'))}
      >
        <ChipGroup<Asset | ''>
          label={t('manual.asset')}
          options={ASSETS.map((a) => ({ value: a, label: a }))}
          value={input.asset}
          onChange={(v) => {
            set({ asset: v });
            blur('asset');
          }}
        />
        {price !== null && asset && (
          <p className="figure text-small text-muted">
            {t('manual.currentPrice', { price: formatPrice(asset, price) })}
          </p>
        )}
        {fieldError('asset')}
      </div>

      <div
        className="grid gap-2"
        ref={(el) => void (refs.current.side = el?.querySelector('button'))}
      >
        <ChipGroup<Side | ''>
          label={t('manual.side')}
          options={[
            { value: 'long', label: t('manual.long') },
            { value: 'short', label: t('manual.short') },
          ]}
          value={input.side}
          onChange={(v) => {
            set({ side: v });
            blur('side');
          }}
        />
        {fieldError('side')}
      </div>

      {(['liq', 'margin'] as const).map((f) => (
        <div key={f} className="grid gap-2">
          <label htmlFor={`manual-${f}`} className="text-small text-muted">
            {t(f === 'liq' ? 'manual.liq' : 'manual.margin')}
          </label>
          <div className="relative">
            <span
              aria-hidden="true"
              className="figure absolute top-1/2 left-3 -translate-y-1/2 text-muted"
            >
              $
            </span>
            <input
              id={`manual-${f}`}
              ref={(el) => void (refs.current[f] = el)}
              inputMode="decimal"
              autoComplete="off"
              placeholder={f === 'liq' ? '143.20' : '100'}
              value={input[f]}
              onChange={(e) => set({ [f]: e.target.value })}
              onBlur={() => blur(f)}
              aria-invalid={errorFor(f) ? true : undefined}
              aria-describedby={
                [errorFor(f) && `manual-${f}-error`, f === 'liq' && 'manual-liq-help']
                  .filter(Boolean)
                  .join(' ') || undefined
              }
              className={inputClass}
            />
          </div>
          {f === 'liq' && (
            <p id="manual-liq-help" className="text-small text-muted">
              {t('manual.liqHelp')}
            </p>
          )}
          {fieldError(f)}
        </div>
      ))}

      <Button type="submit" fullWidth>
        {t('manual.continue')}
      </Button>
    </form>
  );
}
