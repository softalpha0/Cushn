import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Geist, Geist_Mono } from 'next/font/google';
import { ServiceWorker } from '@/components/ServiceWorker';
import { WalletProviders } from '@/components/wallet/WalletProviders';
import { copy } from '@/lib/copy';
import './globals.css';

// DESIGN.md Part B §2.2: Bricolage Grotesque (headings), Geist (body), Geist Mono (numbers).
// next/font self-hosts them at build time, so there's no layout shift and no request to Google from the browser.
const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-bricolage',
  display: 'swap',
});
const geist = Geist({ subsets: ['latin'], variable: '--font-geist', display: 'swap' });
const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Cushn — Liquidation cover for Solana perps',
  description: `${copy['hero.title']} ${copy['hero.sub']}`,
  applicationName: 'Cushn',
  appleWebApp: { capable: true, title: 'Cushn', statusBarStyle: 'black' },
};

export const viewport: Viewport = {
  themeColor: '#111113', // token `bg` (metadata needs a literal value)
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${bricolage.variable} ${geist.variable} ${geistMono.variable}`}>
      <body className="min-h-dvh bg-bg text-text">
        <WalletProviders>{children}</WalletProviders>
        <ServiceWorker />
      </body>
    </html>
  );
}
