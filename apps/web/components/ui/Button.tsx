'use client';

import { LoaderCircle } from 'lucide-react';
import { type ButtonHTMLAttributes, type ReactNode, useId } from 'react';

/**
 * C-01 Button (DESIGN Part B §6). Labels name the action ("Review cover", not "Continue").
 * - primary: the ONE amber action per screen (P2) · secondary · tertiary (text) · destructive
 * - loading shows a spinner + a verb ("Confirming…") and blocks double taps
 * - disabledReason is shown under the button and linked for screen readers
 */
export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'destructive';

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-accent-ink active:bg-accent-press',
  secondary: 'bg-surface-2 text-text active:bg-border',
  tertiary: 'bg-transparent text-text underline-offset-4 hover:underline',
  destructive: 'border border-danger bg-transparent text-danger active:bg-surface-2',
};

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  variant?: ButtonVariant;
  /** md = 48 px, sm = 44 px (DESIGN Part F A-30: every target ≥ 44 px). */
  size?: 'md' | 'sm';
  loading?: boolean;
  /** Shown instead of the label while loading, e.g. "Confirming…". */
  loadingLabel?: string;
  /** Why the button is disabled. Rendering it disables the button. */
  disabledReason?: string;
  fullWidth?: boolean;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  loadingLabel,
  disabledReason,
  fullWidth = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const reasonId = useId();
  const isDisabled = Boolean(disabled || disabledReason || loading);
  const height = size === 'md' ? 'h-12' : 'h-11';
  return (
    <div className={fullWidth ? 'w-full' : 'inline-flex flex-col'}>
      <button
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        aria-describedby={disabledReason ? reasonId : undefined}
        className={`inline-flex ${height} items-center justify-center gap-2 rounded-pill px-6 text-body font-semibold transition-[transform,background-color] duration-[var(--dur-fast)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100 ${VARIANT[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
        {...rest}
      >
        {loading && (
          <LoaderCircle aria-hidden="true" className="size-5 animate-spin" strokeWidth={1.5} />
        )}
        {loading && loadingLabel ? loadingLabel : children}
      </button>
      {disabledReason && (
        <p id={reasonId} className="mt-2 text-small text-muted">
          {disabledReason}
        </p>
      )}
    </div>
  );
}
