import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import {
  getFormatter,
  getMessages,
  getTranslations,
  setRequestLocale,
} from 'next-intl/server';

import Cta from './_components/Cta';
import Faq, { FAQ_IDS } from './_components/Faq';
import Features from './_components/Features';
import Hero from './_components/Hero';
import HowItWorks from './_components/HowItWorks';
import Mcp from './_components/Mcp';
import Pricing from './_components/Pricing';
import SampleReport from './_components/SampleReport';
import Sources from './_components/Sources';
import UseCases from './_components/UseCases';
import JsonLd from '@/components/JsonLd';
import { PRO_PRICE } from '@/config/plans';
import { SITE_CONFIG } from '@/config/site';
import { sourceValues } from '@/lib/sources';
import { pickHomeMessages } from '@/i18n/clientMessages';
import type { Locale } from '@/i18n/locales';
import {
  ORGANIZATION_ID,
  pageJsonLd,
  publicMetadata,
  siteTexts,
} from '@/lib/seo';

interface HomeProps {
  params: Promise<{ locale: Locale }>;
}

async function homePage(locale: Locale) {
  const t = await getTranslations({ locale, namespace: 'site' });
  return {
    path: '/',
    title: t('metaTitle'),
    description: t('metaDescription'),
    site: await siteTexts(locale),
  };
}

export async function generateMetadata({
  params,
}: HomeProps): Promise<Metadata> {
  return publicMetadata(await homePage((await params).locale));
}

const proPrice = parseInt(PRO_PRICE.month, 10);

async function homeJsonLd(locale: Locale) {
  const t = await getTranslations({ locale, namespace: 'home' });
  const tPlan = await getTranslations({ locale, namespace: 'planName' });
  const sources = sourceValues(await getFormatter({ locale }));

  return pageJsonLd(await homePage(locale), {
    nodes: [
      {
        '@type': 'SoftwareApplication',
        '@id': `${SITE_CONFIG.domain}/#software`,
        name: SITE_CONFIG.name,
        applicationCategory: 'HealthApplication',
        operatingSystem: 'Web',
        url: SITE_CONFIG.domain,
        description: t('appDescription'),
        provider: { '@id': ORGANIZATION_ID },
        featureList: [
          t('capability1'),
          t('capability2'),
          t('capability3', sources),
          t('capability4', sources),
        ],
        offers: [
          {
            '@type': 'Offer',
            name: tPlan('free'),
            price: 0,
            priceCurrency: 'EUR',
          },
          {
            '@type': 'Offer',
            name: tPlan('pro'),
            price: proPrice,
            priceCurrency: 'EUR',
            priceSpecification: {
              '@type': 'UnitPriceSpecification',
              price: proPrice,
              priceCurrency: 'EUR',
              unitCode: 'MON',
              valueAddedTaxIncluded: true,
            },
          },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${SITE_CONFIG.domain}/#faq`,
        mainEntity: FAQ_IDS.map(id => ({
          '@type': 'Question',
          name: t(`faq.${id}.q`),
          acceptedAnswer: {
            '@type': 'Answer',
            text: t.markup(`faq.${id}.a`, {
              ...sources,
              b: chunks => chunks,
            }),
          },
        })),
      },
    ],
  });
}

export default async function Home({ params }: HomeProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <NextIntlClientProvider messages={pickHomeMessages(await getMessages())}>
      <JsonLd data={await homeJsonLd(locale)} />
      <Hero />
      <HowItWorks />
      <Sources />
      <Features />
      <SampleReport />
      <UseCases />
      <Mcp />
      <Pricing />
      <Faq />
      <Cta />
    </NextIntlClientProvider>
  );
}
