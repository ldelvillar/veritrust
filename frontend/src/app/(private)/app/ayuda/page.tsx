import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';

import { SITE_CONFIG } from '@/config/site';

import HelpArticleCatalog from './_components/HelpArticleCatalog';
import HelpCategories from './_components/HelpCategories';
import HelpContactStrip from './_components/HelpContactStrip';
import HelpFaqSection from './_components/HelpFaqSection';
import HelpHero from './_components/HelpHero';
import HelpSteps from './_components/HelpSteps';
import { buildHelpContent } from './helpContent';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('help');
  return { title: t('metaTitle'), description: t('metaDescription') };
}

export default async function AyudaPage() {
  const { articles, categories, faq, popular, steps } = buildHelpContent(
    await getTranslations('help'),
    await getFormatter()
  );

  return (
    <div className="mx-auto w-full max-w-270 px-4 py-8 md:px-8 md:py-10">
      <HelpHero articles={articles} faq={faq} popular={popular} />
      <HelpCategories articles={articles} categories={categories} />
      <HelpArticleCatalog articles={articles} categories={categories} />
      <HelpSteps steps={steps} />
      <HelpFaqSection faq={faq} />
      <HelpContactStrip email={SITE_CONFIG.email} />
    </div>
  );
}
