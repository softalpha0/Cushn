import { CirclePause, Info, type LucideIcon, TriangleAlert, WifiOff } from 'lucide-react';

/**
 * C-12 Banner: sits under the header, pushes content down, not dismissible while true
 * (DESIGN Part B §6). Text comes from the banner.* copy keys.
 */
export type BannerVariant = 'offline' | 'wrongNetwork' | 'buyingPaused' | 'resolvingLate';

const STYLE: Record<BannerVariant, { icon: LucideIcon; className: string; urgent: boolean }> = {
  offline: { icon: WifiOff, className: 'border-warn text-warn', urgent: false },
  wrongNetwork: { icon: TriangleAlert, className: 'border-danger text-danger', urgent: true },
  buyingPaused: { icon: CirclePause, className: 'border-warn text-warn', urgent: false },
  resolvingLate: { icon: Info, className: 'border-info text-info', urgent: false },
};

export function Banner({ variant, children }: { variant: BannerVariant; children: string }) {
  const { icon: Icon, className, urgent } = STYLE[variant];
  return (
    <div
      role={urgent ? 'alert' : 'status'}
      className={`flex items-start gap-2 border-l-4 bg-surface px-4 py-3 text-body ${className}`}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" strokeWidth={1.5} />
      <p className="text-text">{children}</p>
    </div>
  );
}
