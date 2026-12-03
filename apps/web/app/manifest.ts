import type { MetadataRoute } from 'next';

/** PWA manifest (TDD §9.3, D-8): installable, opens full-screen on the trader's positions. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Cushn — Liquidation cover for Solana perps',
    short_name: 'Cushn',
    description: 'Pay a little. Keep your margin if the wick comes.',
    start_url: '/positions',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#111113', // token `bg`
    theme_color: '#111113',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
