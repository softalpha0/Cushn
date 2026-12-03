import type { NavKey } from '@/components/ui/AppNav';

const NAV_FOR_PATH: [string, NavKey][] = [
  ['/positions', 'positions'],
  ['/cover', 'positions'],
  ['/covers', 'covers'],
  ['/stats', 'stats'],
];

/** Pages anyone can open without a wallet (they render inside the app frame). */
export const PUBLIC_PATHS = ['/stats', '/blink'];
export const isPublicPath = (pathname: string) =>
  PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

/** Whole path segments only: "/cover/new" → positions, but "/covers" must not match "/cover". */
export function activeNav(pathname: string): NavKey {
  return (
    NAV_FOR_PATH.find(
      ([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )?.[1] ?? 'more'
  );
}
