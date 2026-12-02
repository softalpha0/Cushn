import Link from 'next/link';
import { CushionMeter } from '@/components/ui/CushionMeter';
import { StatTiles } from '@/components/landing/StatTiles';
import { Wordmark } from '@/components/Wordmark';
import { t } from '@/lib/copy';
import { formatPrice, usdToBase } from '@/lib/format';

// 🧪 Example numbers for the landing meter (DESIGN Part D: SOL $150.00, strike $143.50, liq $143.20).
// Replaced by a live SOL price once a price source exists (Feature 12).
const EXAMPLE = { price: usdToBase('150'), strike: usdToBase('143.50'), liq: usdToBase('143.20') };

const REPO_URL = 'https://github.com/softalpha0/Cushn';

/**
 * S-01 Landing (DESIGN.md Part C). Feature 1: static version.
 * Wallet connect arrives in Feature 5, live stats in Feature 14, latest results in Feature 12.
 */
export default function LandingPage() {
  const steps = [t('landing.step1'), t('landing.step2'), t('landing.step3')];

  return (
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
        <button
          type="button"
          disabled
          aria-describedby="cta-soon"
          className="h-11 rounded-pill bg-surface-2 px-4 text-body font-semibold text-muted disabled:cursor-not-allowed"
        >
          {t('nav.connect')}
        </button>
      </header>

      <main className="flex-1 pb-12">
        <section className="pt-6 pb-8 xl:grid xl:grid-cols-2 xl:items-center xl:gap-8 xl:pt-12">
          <div>
            <h1 className="font-heading text-display font-bold lg:text-display-lg">
              {t('hero.title')}
            </h1>
            <p className="mt-3 text-body text-muted">{t('hero.sub')}</p>
          </div>

          <div className="mt-6 xl:mt-0">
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
            <button
              type="button"
              disabled
              aria-describedby="cta-soon"
              className="h-12 w-full rounded-pill bg-accent px-6 text-body font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-60 md:w-auto md:self-start"
            >
              {t('landing.cta')}
            </button>
            <p id="cta-soon" className="text-small text-muted">
              {t('landing.ctaSoon')}
            </p>
            <a
              href="#how-it-works"
              className="inline-flex h-12 items-center self-start rounded-pill text-body font-semibold text-text underline-offset-4 hover:underline"
            >
              {t('landing.howItWorks')} <span aria-hidden="true">&nbsp;→</span>
            </a>
          </div>
        </section>

        <section className="py-4">
          <StatTiles />
        </section>

        <section id="how-it-works" aria-labelledby="how-title" className="scroll-mt-4 py-8">
          <h2 id="how-title" className="font-heading text-h2 font-semibold">
            {t('landing.howItWorks')}
          </h2>
          <ol className="mt-4 grid gap-3 lg:grid-cols-3">
            {steps.map((step, i) => (
              <li key={step} className="flex gap-3 rounded-md border border-border bg-surface p-4">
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

        <section aria-labelledby="results-title" className="py-8">
          <h2 id="results-title" className="font-heading text-h2 font-semibold">
            {t('landing.resolutionsTitle')}
          </h2>
          {/* Empty state is true today; Feature 12 fills this with proof links. */}
          <p className="mt-3 text-muted">{t('landing.noResolutions')}</p>
        </section>
      </main>

      <footer className="flex items-center justify-between border-t border-border py-6 text-small text-muted">
        <Wordmark />
        <a
          href={REPO_URL}
          className="inline-flex min-h-11 items-center text-info underline-offset-4 hover:underline"
        >
          {t('footer.github')}
        </a>
      </footer>
    </div>
  );
}
