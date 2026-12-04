import type { Metadata } from 'next';
import Link from 'next/link';
import { RisksList } from '@/components/cover/RisksList';
import { MoneyFlow } from '@/components/landing/MoneyFlow';
import { t } from '@/lib/copy';

export const metadata: Metadata = { title: 'How Cushn works — Cushn' };

/** S-13 How it works & risks (DESIGN Part C). Open to anyone. */
export default function HowItWorksPage() {
  return (
    <main className="mx-auto grid max-w-xl gap-8 px-4 py-8">
      <h1 className="font-heading text-h1 font-bold">{t('howItWorks.title')}</h1>
      <ol className="grid list-decimal gap-2 pl-5">
        <li>{t('landing.step1')}</li>
        <li>{t('landing.step2')}</li>
        <li>{t('landing.step3')}</li>
      </ol>
      <MoneyFlow full />
      <section className="grid gap-4">
        <h2 className="font-heading text-h2 font-bold">{t('howItWorks.risksTitle')}</h2>
        <RisksList headingLevel="h3" />
      </section>
      <Link href="/" className="inline-flex min-h-11 items-center self-start text-accent underline">
        {t('howItWorks.backToApp')}
      </Link>
    </main>
  );
}
