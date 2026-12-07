import Link from 'next/link';
import { t, type CopyKey } from '@/lib/copy';

/**
 * "Where the money comes from" (DESIGN S-01 and S-13): who pays a winning cover and where the
 * trader's money goes. Landing shows the three points; /how-it-works adds the worked example.
 * Example numbers match the README: $100 back for $8, a $500 seed.
 */
const POINTS = ['money.p1', 'money.p2', 'money.p3'] as const satisfies readonly CopyKey[];

const EXAMPLE_ROWS = [
  ['money.rowSeed', 'money.seedTouched', 'money.seedNot'],
  ['money.rowPaid', 'money.paidTouched', 'money.paidNot'],
  ['money.rowPayout', 'money.payoutTouched', 'money.payoutNot'],
  ['money.rowBack', 'money.backTouched', 'money.backNot'],
  ['money.rowTrader', 'money.traderTouched', 'money.traderNot'],
  ['money.rowCushn', 'money.cushnTouched', 'money.cushnNot'],
] as const satisfies readonly (readonly [CopyKey, CopyKey, CopyKey])[];

export function MoneyFlow({ full = false }: { full?: boolean }) {
  return (
    <section id="money" aria-labelledby="money-title" className="grid scroll-mt-4 gap-4">
      <h2 id="money-title" className="font-heading text-h2 font-semibold">
        {t('money.title')}
      </h2>
      <ol className={`grid gap-3 ${full ? '' : 'lg:grid-cols-3'}`}>
        {POINTS.map((key, i) => (
          <li key={key} className="flex gap-3 rounded-md border border-border bg-surface p-4">
            <span
              aria-hidden="true"
              className="figure flex size-6 shrink-0 items-center justify-center rounded-pill bg-surface-2 text-label text-accent"
            >
              {i + 1}
            </span>
            <span>{t(key)}</span>
          </li>
        ))}
      </ol>

      {full ? (
        <>
          <h3 className="font-heading text-body font-semibold">{t('money.exampleTitle')}</h3>
          <p className="text-small text-muted">{t('money.exampleIntro')}</p>
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full min-w-[20rem] text-small">
              <thead className="bg-surface-2 text-left">
                <tr>
                  <th scope="col" className="p-3 font-semibold">
                    <span className="sr-only">{t('money.exampleTitle')}</span>
                  </th>
                  <th scope="col" className="p-3 font-semibold text-warn">
                    {t('money.colTouched')}
                  </th>
                  <th scope="col" className="p-3 font-semibold">
                    {t('money.colNot')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {EXAMPLE_ROWS.map(([label, touched, not]) => (
                  <tr key={label} className="border-t border-border">
                    <th scope="row" className="p-3 text-left font-normal text-muted">
                      {t(label)}
                    </th>
                    <td className="figure p-3">{t(touched)}</td>
                    <td className="figure p-3">{t(not)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3 className="font-heading text-body font-semibold">{t('money.otherSideTitle')}</h3>
          <p className="text-small text-muted">{t('money.otherSide')}</p>
          <p className="text-small text-muted">{t('money.depositors')}</p>
          <h3 className="font-heading text-body font-semibold">{t('money.limitsTitle')}</h3>
          <p className="text-small text-muted">{t('money.limits')}</p>
          <h3 className="font-heading text-body font-semibold">{t('money.hedgeTitle')}</h3>
          <p className="text-small text-muted">{t('money.hedge')}</p>
          <p className="text-small text-muted">{t('money.basis')}</p>
          <Link
            href="/stats"
            className="inline-flex min-h-11 items-center self-start text-small text-accent underline"
          >
            {t('money.seeStats')}
          </Link>
        </>
      ) : (
        <Link
          href="/how-it-works#money"
          className="inline-flex min-h-11 items-center self-start text-body font-semibold text-text underline-offset-4 hover:underline"
        >
          {t('money.fullExample')} <span aria-hidden="true">&nbsp;→</span>
        </Link>
      )}
    </section>
  );
}
