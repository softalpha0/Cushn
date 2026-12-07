import Link from 'next/link';
import { CushionMeter } from '@/components/ui/CushionMeter';
import { MoneyFlow } from '@/components/landing/MoneyFlow';
import { RecentResults } from '@/components/landing/RecentResults';
import { StatTiles } from '@/components/landing/StatTiles';
import { Wordmark } from '@/components/Wordmark';
import { LandingCta } from '@/components/wallet/LandingCta';
import { LandingWallet } from '@/components/wallet/LandingWallet';
import { OpenInSolflare } from '@/components/wallet/OpenInSolflare';
import { WalletButton } from '@/components/wallet/WalletButton';
import { t } from '@/lib/copy';
import { formatPrice, usdToBase } from '@/lib/format';

// Example numbers for the landing meter, matching the example card and the money example
// (SOL long, liquidation near $66, cover at $66). Dec 7 plain-words pass.
const EXAMPLE = { price: usdToBase('72'), strike: usdToBase('66'), liq: usdToBase('65.80') };

const REPO_URL = 'https://github.com/softalpha0/Cushn';

/**
 * S-01 Landing (DESIGN.md Part C). Feature 1: static version.
 * Live stats and latest results come from the worker's /stats (Feature 14).
 */
export default function LandingPage() {
  const steps = [t('landing.step1'), t('landing.step2'), t('landing.step3')];
  const example = [
    t('landing.example1'),
    t('landing.example2'),
    t('landing.example3'),
    t('landing.example4'),
  ];
  const forYou = [t('landing.forYou1'), t('landing.forYou2'), t('landing.forYou3')];
  const need = [t('landing.need1'), t('landing.need2'), t('landing.need3')];

  return (
    <LandingWallet>
      <div className="mx-auto flex min-h-dvh max-w-page flex-col px-4 lg:px-6 xl:max-w-wide xl:px-8">
        <header className="flex h-16 items-center justify-between">
          <Link
            href="/"
            aria-label={t('footer.home')}
            className="inline-flex min-h-11 items-center rounded-sm"
          >
            <Wordmark />
          </Link>
          {/* Secondary style: the one amber primary on this screen is the hero CTA (P2). */}
          <WalletButton />
        </header>

        <main className="flex-1 pb-12">
          <section className="pt-6 pb-8 xl:grid xl:grid-cols-2 xl:items-center xl:gap-8 xl:pt-12">
            <div>
              <p className="text-label font-semibold text-accent">{t('hero.kicker')}</p>
              <h1 className="mt-2 font-heading text-display font-bold lg:text-display-lg">
                {t('hero.title')}
              </h1>
              <p className="mt-3 text-body text-muted">{t('hero.sub')}</p>
            </div>

            <div className="mt-6 grid gap-4 xl:mt-0">
              <div className="rounded-md border border-border bg-surface p-4">
                <p className="text-label font-semibold text-muted">{t('landing.exampleTitle')}</p>
                <ul className="mt-2 grid gap-1.5 text-body">
                  {example.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
              <CushionMeter
                asset="SOL"
                side="long"
                price={EXAMPLE.price}
                strike={EXAMPLE.strike}
                liq={EXAMPLE.liq}
                exampleLabel={t('landing.demoMeterLabel', {
                  price: formatPrice('SOL', EXAMPLE.price),
                  strike: formatPrice('SOL', EXAMPLE.strike),
                })}
              />
            </div>

            <div className="mt-6 flex flex-col gap-2 xl:col-start-1 xl:mt-0">
              <LandingCta />
              <p className="text-small text-muted">{t('landing.ctaHint')}</p>
              <OpenInSolflare />
              <a
                href="#how-it-works"
                className="inline-flex h-12 items-center self-start rounded-pill text-body font-semibold text-text underline-offset-4 hover:underline"
              >
                {t('landing.howItWorks')} <span aria-hidden="true">&nbsp;→</span>
              </a>
            </div>
          </section>

          <div className="grid gap-4 py-4 lg:grid-cols-2">
            <ListCard id="for-you" title={t('landing.forYouTitle')} items={forYou} />
            <ListCard id="need" title={t('landing.needTitle')} items={need} />
          </div>

          <section className="py-4">
            <StatTiles />
          </section>

          <section id="how-it-works" aria-labelledby="how-title" className="scroll-mt-4 py-8">
            <h2 id="how-title" className="font-heading text-h2 font-semibold">
              {t('landing.howItWorks')}
            </h2>
            <ol className="mt-4 grid gap-3 lg:grid-cols-3">
              {steps.map((step, i) => (
                <li
                  key={step}
                  className="flex gap-3 rounded-md border border-border bg-surface p-4"
                >
                  <span
                    aria-hidden="true"
                    className="figure flex size-6 shrink-0 items-center justify-center rounded-pill bg-surface-2 text-label text-accent"
                  >
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <div className="py-8">
            <MoneyFlow />
          </div>

          <section
            aria-labelledby="earn-title"
            className="rounded-md border border-border bg-surface p-4"
          >
            <h2 id="earn-title" className="font-heading text-h2 font-semibold">
              {t('landing.backTitle')}
            </h2>
            <p className="mt-2 text-muted">{t('landing.backText')}</p>
            <Link
              href="/back"
              className="mt-2 inline-flex min-h-11 items-center font-semibold text-text underline-offset-4 hover:underline"
            >
              {t('landing.backLink')} <span aria-hidden="true">&nbsp;→</span>
            </Link>
          </section>

          <section aria-labelledby="results-title" className="py-8">
            <h2 id="results-title" className="font-heading text-h2 font-semibold">
              {t('landing.resolutionsTitle')}
            </h2>
            <RecentResults />
          </section>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-6 text-small text-muted">
          <Wordmark />
          <span>{t('footer.builtOn')}</span>
          <a
            href={REPO_URL}
            className="inline-flex min-h-11 min-w-11 items-center justify-center text-info underline-offset-4 hover:underline"
          >
            {t('footer.github')}
          </a>
        </footer>
      </div>
    </LandingWallet>
  );
}

/** A titled list card ("Is this for you?", "What you need to try it"). */
function ListCard({ id, title, items }: { id: string; title: string; items: string[] }) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="rounded-md border border-border bg-surface p-4"
    >
      <h2 id={`${id}-title`} className="font-heading text-h2 font-semibold">
        {title}
      </h2>
      <ul className="mt-3 grid gap-2">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span aria-hidden="true" className="text-accent">
              •
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
