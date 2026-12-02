import {
  Circle,
  CircleCheck,
  CircleMinus,
  CirclePlus,
  Hourglass,
  type LucideIcon,
  Zap,
} from 'lucide-react';
import { type CopyKey, t } from '@/lib/copy';

/**
 * C-05 StatusBadge: icon + word, never colour alone (DESIGN Part F A-03).
 * Status colours are only used for status (DESIGN Part B §8).
 */
export type CoverStatus =
  'live' | 'touched' | 'ready' | 'redeemed' | 'expired' | 'resolving' | 'new';

const STYLE: Record<CoverStatus, { icon: LucideIcon; className: string; key: CopyKey }> = {
  live: { icon: Circle, className: 'text-text [&_svg]:fill-current', key: 'status.live' },
  touched: { icon: Zap, className: 'text-warn', key: 'status.touched' },
  ready: { icon: CircleCheck, className: 'text-safe', key: 'status.ready' },
  redeemed: { icon: CircleCheck, className: 'text-safe', key: 'status.redeemed' },
  expired: { icon: CircleMinus, className: 'text-muted', key: 'status.expired' },
  resolving: { icon: Hourglass, className: 'text-info', key: 'status.resolving' },
  new: {
    icon: CirclePlus,
    className: 'border border-dashed border-border-strong text-muted',
    key: 'status.new',
  },
};

export function StatusBadge({ status }: { status: CoverStatus }) {
  const { icon: Icon, className, key } = STYLE[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-pill bg-surface-2 px-2.5 py-1 text-label ${className}`}
    >
      <Icon
        aria-hidden="true"
        className={status === 'live' ? 'size-2' : 'size-4'}
        strokeWidth={1.5}
      />
      {t(key)}
    </span>
  );
}
