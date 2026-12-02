import { BarChart3, ChartCandlestick, Layers, type LucideIcon, Menu } from 'lucide-react';
import Link from 'next/link';
import { type CopyKey, t } from '@/lib/copy';

/**
 * C-15 TabBar (< 768 px, fixed to the bottom, 64 px + safe area) / TopBar items (≥ 768 px).
 * Four destinations: Positions · Covers · Stats · More (DESIGN Part B §6, PRODUCT Part B §3).
 * Covers use the Layers icon, not a shield (a shield implies insurance; DESIGN §5).
 */
export type NavKey = 'positions' | 'covers' | 'stats' | 'more';

const ITEMS: { key: NavKey; href: string; icon: LucideIcon; label: CopyKey }[] = [
  { key: 'positions', href: '/positions', icon: ChartCandlestick, label: 'nav.positions' },
  { key: 'covers', href: '/covers', icon: Layers, label: 'nav.covers' },
  { key: 'stats', href: '/stats', icon: BarChart3, label: 'nav.stats' },
  { key: 'more', href: '/settings', icon: Menu, label: 'nav.more' },
];

export function AppNav({ active, preview = false }: { active: NavKey; preview?: boolean }) {
  return (
    <nav
      aria-label="Main"
      className={`${preview ? 'relative' : 'fixed inset-x-0 bottom-0 z-[var(--z-sticky)] lg:static'} border-t border-border bg-bg pb-[env(safe-area-inset-bottom)] lg:border-t-0 lg:bg-transparent lg:pb-0`}
    >
      <ul className="grid h-16 grid-cols-4 lg:flex lg:h-auto lg:gap-1">
        {ITEMS.map(({ key, href, icon: Icon, label }) => {
          const current = key === active;
          return (
            <li key={key}>
              <Link
                href={href}
                // Not prefetched yet: Covers, Stats and More pages arrive in later features.
                prefetch={false}
                aria-current={current ? 'page' : undefined}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-label lg:h-11 lg:flex-row lg:gap-2 lg:rounded-pill lg:px-4 lg:text-body ${
                  current ? 'text-accent lg:bg-surface-2' : 'text-muted hover:text-text'
                }`}
              >
                <Icon aria-hidden="true" className="size-6 lg:size-5" strokeWidth={1.5} />
                {t(label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
