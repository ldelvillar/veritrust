import type { Metadata } from 'next';
import Cta from './_components/Cta';
import Faq, { faqEntries } from './_components/Faq';
import Features from './_components/Features';
import Hero from './_components/Hero';
import HowItWorks from './_components/HowItWorks';
import Mcp from './_components/Mcp';
import Pricing from './_components/Pricing';
import SampleReport from './_components/SampleReport';
import Sources from './_components/Sources';
import UseCases from './_components/UseCases';
import JsonLd from '@/components/JsonLd';
import { PLAN_LABEL, PRO_PRICE } from '@/config/plans';
import { SITE_CONFIG } from '@/config/site';
import { ORGANIZATION_ID, pageJsonLd, publicMetadata } from '@/lib/seo';

const PAGE = {
  path: '/',
  title: 'Detector de desinformación médica con IA',
  description: SITE_CONFIG.seo.defaultDescription,
};

export const metadata: Metadata = publicMetadata(PAGE);

const proPrice = parseInt(PRO_PRICE.month, 10);

const jsonLd = pageJsonLd(PAGE, {
  nodes: [
    {
      '@type': 'SoftwareApplication',
      '@id': `${SITE_CONFIG.domain}/#software`,
      name: SITE_CONFIG.name,
      applicationCategory: 'HealthApplication',
      operatingSystem: 'Web',
      url: SITE_CONFIG.domain,
      description: SITE_CONFIG.seo.appDescription,
      provider: { '@id': ORGANIZATION_ID },
      featureList: [
        'Análisis médico afirmación por afirmación',
        'Análisis de textos, enlaces y archivos PDF, TXT y MD',
        'Búsqueda en literatura científica (PubMed, Europe PMC)',
        'Consulta de fichas de medicamentos (openFDA, CIMA)',
      ],
      offers: [
        {
          '@type': 'Offer',
          name: PLAN_LABEL.free,
          price: 0,
          priceCurrency: 'EUR',
        },
        {
          '@type': 'Offer',
          name: PLAN_LABEL.pro,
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
      mainEntity: faqEntries.map(({ q, plain }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: plain },
      })),
    },
  ],
});

export default function Home() {
  return (
    <>
      <JsonLd data={jsonLd} />
      <Hero />
      <Sources />
      <HowItWorks />
      <Features />
      <SampleReport />
      <UseCases />
      <Mcp />
      <Pricing />
      <Faq />
      <Cta />
    </>
  );
}
