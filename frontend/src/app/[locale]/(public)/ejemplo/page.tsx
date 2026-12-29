import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import DocumentIcon from '@/assets/Document';
import PublicReport from '../_components/PublicReport';
import JsonLd from '@/components/JsonLd';
import PublicButton from '@/components/PublicButton';
import type { ReportView } from '@/components/analysis-result/types';
import type { Locale } from '@/i18n/locales';
import { pageJsonLd, publicMetadata, siteTexts } from '@/lib/seo';

interface EjemploPageProps {
  params: Promise<{ locale: Locale }>;
}

async function ejemploPage(locale: Locale) {
  const t = await getTranslations({ locale, namespace: 'example' });
  return {
    path: '/ejemplo',
    title: t('metaTitle'),
    description: t('metaDescription'),
    site: await siteTexts(locale),
  };
}

export async function generateMetadata({
  params,
}: EjemploPageProps): Promise<Metadata> {
  return publicMetadata(await ejemploPage((await params).locale));
}

// Real Analysis from 14 Oct 2026, copied from the API, with its title, databases and study types added by hand, its quotes from the real quoting step (source_quotes v3) run on these abstracts and their translations from source_quotes v5 run on those quotes, and its headline, summary and reasons condensed by hand from its original report, since all came later.
const SAMPLE_REPORT: ReportView = {
  source_type: 'text',
  input_text:
    'El consumo diario de vitamina C en dosis altas previene por completo el resfriado común y refuerza el sistema inmunitario sin ningún riesgo, según un estudio reciente.',
  input_url: null,
  title: 'Vitamina C en dosis altas y prevención del resfriado',
  headline:
    'La vitamina C en dosis altas no previene el resfriado ni es inocua',
  searched_databases: ['pubmed', 'europepmc'],
  label: 'falsa',
  confidence: 0.7083333333333333,
  evidence_coverage: 1.0,
  // The report shows the summary and reasons, never the Markdown explanation.
  explanation: null,
  summary: [
    {
      text: 'Los suplementos de vitamina C en dosis altas no previenen el resfriado en la población general.',
      sources: [0],
    },
    {
      text: 'Tampoco refuerzan la inmunidad sin riesgos: en personas sin déficit su beneficio es incierto y su uso debe supervisarse.',
      sources: [2, 3],
    },
  ],
  status: 'done',
  error_code: null,
  created_at: '2026-10-14T10:40:29.641Z',
  completed_at: '2026-10-14T10:40:49.214Z',
  file_filename: null,
  claims: [
    {
      text: 'El consumo diario de vitamina C en dosis altas previene por completo el resfriado común.',
      excerpt: 'previene por completo el resfriado común',
      label: 'falsa',
      confidence: 0.6666666666666666,
      why: 'No hay evidencia de que la vitamina C en dosis altas prevenga el resfriado común de manera absoluta. Una dieta equilibrada reduce la susceptibilidad a infecciones, pero los suplementos no han demostrado prevenir el resfriado en la población general.',
      verdict: 'fake',
    },
    {
      text: 'El consumo diario de vitamina C en dosis altas refuerza el sistema inmunitario sin ningún riesgo.',
      excerpt: 'refuerza el sistema inmunitario sin ningún riesgo',
      label: 'falsa',
      confidence: 0.75,
      why: 'No hay pruebas sólidas de que refuerce el sistema inmunitario en personas con niveles normales de vitamina C, y las dosis altas tienen efectos farmacológicos: no están exentas de riesgos y deben ser supervisadas médicamente.',
      verdict: 'fake',
    },
  ],
  sources: [
    {
      title:
        'The Long History of Vitamin C: From Prevention of the Common Cold to Potential Aid in the Treatment of COVID-19.',
      url: 'https://doi.org/10.3389/fimmu.2020.574029',
      database: 'pubmed',
      study_type: 'review',
      source: 'Frontiers in immunology',
      year: '2020',
      quote:
        'No current clinical recommendations support the possibility of significantly decreasing the risk of respiratory infections by using high-dose supplements of vitamin C in a well-nourished general population.',
      quote_es:
        'No existen en la actualidad recomendaciones clínicas que respalden la posibilidad de disminuir significativamente el riesgo de infecciones respiratorias mediante el uso de suplementos de vitamina C en dosis altas en una población general bien nutrida.',
      statements: [
        {
          claim_index: 0,
          text: 'El consumo diario de vitamina C en dosis altas previene por completo el resfriado común.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title: 'Vitamin C in the Prevention and Treatment of the Common Cold.',
      url: 'https://doi.org/10.1177/1559827616629092',
      database: 'pubmed',
      study_type: 'review',
      source: 'American journal of lifestyle medicine',
      year: '2016',
      // Its abstract only states its aim, so it reports no result to quote.
      quote: null,
      quote_es: null,
      statements: [
        {
          claim_index: 0,
          text: 'El consumo diario de vitamina C en dosis altas previene por completo el resfriado común.',
          stance: 'inconclusive',
        },
      ],
    },
    {
      title:
        'Vitamin C-Beyond Deficiency: Mechanisms, Clinical Applications, Formulation and Dosing Considerations, and Safety Across Stress-Responsive Conditions.',
      url: 'https://doi.org/10.3390/nu18142319',
      database: 'europepmc',
      study_type: 'review',
      source: null,
      year: '2026',
      quote:
        'The strength of evidence differs substantially across domains: biochemical functions and deficiency correction are well established, whereas benefits of supraphysiologic oral supplementation in vitamin C-replete patients remain uncertain.',
      quote_es:
        'La fuerza de la evidencia difiere sustancialmente entre dominios: las funciones bioquímicas y la corrección de deficiencias están bien establecidas, mientras que los beneficios de la suplementación oral con dosis suprafisiológicas en pacientes con niveles repletos de vitamina C siguen siendo inciertos.',
      statements: [
        {
          claim_index: 1,
          text: 'El consumo diario de vitamina C en dosis altas refuerza el sistema inmunitario sin ningún riesgo.',
          stance: 'contradicts',
        },
      ],
    },
    {
      title:
        'High-Dose Intravenous Vitamin C in Critical Illness: A Translational Exposure-Response Framework for Biomarker-Guided Precision Therapy.',
      url: 'https://doi.org/10.3390/medsci14030400',
      database: 'europepmc',
      study_type: 'review',
      source: null,
      year: '2026',
      quote:
        'Intravenous administration enables plasma concentrations in the millimolar range (≈1-5 mM), far exceeding those achievable with oral dosing (<100 µM), thereby reaching thresholds required for pharmacodynamic effects on oxidative stress, immune signaling, and endothelial function.',
      quote_es:
        'La administración intravenosa permite concentraciones plasmáticas en el rango milimolar (≈1-5 mM), muy superiores a las alcanzables con la dosificación oral (<100 µM), alcanzando así umbrales necesarios para efectos farmacodinámicos sobre el estrés oxidativo, la señalización inmunitaria y la función endotelial.',
      statements: [
        {
          claim_index: 1,
          text: 'El consumo diario de vitamina C en dosis altas refuerza el sistema inmunitario sin ningún riesgo.',
          stance: 'contradicts',
        },
      ],
    },
  ],
  share_token: null,
  stage: 'health_expert',
  verdict: 'fake',
  credibility: 29,
  confidence_level: 'medium',
};

export default async function EjemploPage({ params }: EjemploPageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('example');
  const jsonLd = pageJsonLd(await ejemploPage(locale), {
    breadcrumb: t('breadcrumb'),
  });

  return (
    <section className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-8 md:px-6 lg:py-10">
      <JsonLd data={jsonLd} />
      <div className="mx-auto mb-6 flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/15 bg-primary/8 px-5 py-4">
        <p className="flex items-center gap-2.5 text-sm font-semibold text-body">
          <DocumentIcon
            className="size-4.5 shrink-0 text-primary"
            aria-hidden
          />
          <span>
            {t.rich('note', {
              b: chunks => <b className="font-bold text-ink">{chunks}</b>,
            })}
          </span>
        </p>
        <PublicButton href="/app/analisis" className="shrink-0">
          {t('analyzeMine')}
        </PublicButton>
      </div>

      <PublicReport result={SAMPLE_REPORT} />
    </section>
  );
}
