'use client';

import { LoaderCircle } from 'lucide-react';
import { type KeyboardEvent, useRef } from 'react';

/**
 * C-02 Chip group: single choice, keyboard = a radio group (arrow keys move and select; A-10).
 * Chip states: default · selected · new market (dashed border-strong) · disabled (with reason) · opening.
 * Min height 44 px.
 */
export interface ChipOption<T extends string | number> {
  value: T;
  label: string;
  /** Extra words for screen readers, e.g. the end time ("1 hour, ends 5:00 PM"). */
  description?: string;
  status?: 'available' | 'new' | 'disabled' | 'opening';
}

export interface ChipGroupProps<T extends string | number> {
  label: string;
  options: readonly ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Horizontal scroll with snap instead of wrapping (length picker on small phones). */
  scroll?: boolean;
}

export function ChipGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  scroll = false,
}: ChipGroupProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const enabled = options.map((o) => o.status !== 'disabled');

  const move = (from: number, dir: 1 | -1) => {
    for (let step = 1; step <= options.length; step++) {
      const i = (from + dir * step + options.length) % options.length;
      const option = options[i];
      if (option && enabled[i]) {
        onChange(option.value);
        refs.current[i]?.focus();
        return;
      }
    }
  };

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      move(index, 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      move(index, -1);
    }
  };

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={
        scroll
          ? 'flex snap-x gap-2 overflow-x-auto pb-1 [mask-image:linear-gradient(to_right,black_90%,transparent)]'
          : 'flex flex-wrap gap-2'
      }
    >
      {options.map((o, i) => {
        const selected = o.value === value;
        const isNew = o.status === 'new';
        const disabled = o.status === 'disabled';
        return (
          <button
            key={String(o.value)}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={o.description ? `${o.label}, ${o.description}` : undefined}
            disabled={disabled}
            tabIndex={i === selectedIndex ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`inline-flex min-h-11 shrink-0 snap-start items-center gap-1.5 rounded-pill border px-4 text-body transition-colors duration-[var(--dur-base)] disabled:cursor-not-allowed disabled:opacity-50 ${
              selected
                ? 'border-accent bg-surface-2 font-semibold text-text'
                : isNew
                  ? 'border-dashed border-border-strong text-muted'
                  : 'border-border-strong text-muted'
            }`}
          >
            {o.status === 'opening' && (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            )}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
