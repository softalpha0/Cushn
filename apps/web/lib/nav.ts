import type { NavKey } from '@/components/ui/AppNav';

const NAV_FOR_PATH: [string, NavKey][] = [
  ['/positions', 'positions'],
  ['/cover', 'positions'],
  ['/covers', 'covers'],
  ['/stats', 'stats'],
];

/** Whole path segments only: "/cover/new" → positions, but "/covers" must not match "/cover". */
export function activeNav(pathname: string): NavKey {
  return (
    NAV_FOR_PATH.find(
      ([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )?.[1] ?? 'more'
  );
}
