import Link from 'next/link';
import type { ReactNode } from 'react';

import AnalysisResult from '@/components/AnalysisResult';
import JsonLd from '@/components/JsonLd';
import type { ReportView } from '@/components/analysis-result/types';
import { ORGANIZATION_ID, pageJsonLd } from '@/lib/seo';
import { MYTHS_PAGE, type Myth } from '../myths';
import AnalyzeCta from './AnalyzeCta';

const linkClass =
  'font-medium text-primary underline underline-offset-2 hover:text-primary-strong';

/** Link to a study or official source, opened in a new tab. */
export function Source({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={linkClass}
    >
      {children}
    </a>
  );
}

export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-10">
      <h2 className="text-2xl font-bold text-ink">{title}</h2>
      <div className="mt-3 space-y-4 text-lg leading-relaxed text-body">
        {children}
      </div>
    </section>
  );
}

const longDate = (date: string) =>
  new Date(date).toLocaleDateString('es-ES', {
    dateStyle: 'long',
    timeZone: 'Europe/Madrid',
  });

interface MythPageProps {
  myth: Myth;
  /** The answer in a sentence or two, shown under the title. */
  answer: ReactNode;
  report: ReportView;
  /** Whether the report is on a longer text of ours that joins several claims, not on one sentence. */
  isLongText?: boolean;
  /** What the text adds to the report or corrects in it. */
  reportNote: ReactNode;
  children: ReactNode;
}

/** Page that answers a health myth in prose and then shows the report VeriTrust gave on it. */
export default function MythPage({
  myth,
  answer,
  report,
  isLongText = false,
  reportNote,
  children,
}: MythPageProps) {
  const analyzedOn = longDate(report.created_at);
  const jsonLd = pageJsonLd(myth, {
    breadcrumb: myth.name,
    parent: MYTHS_PAGE,
    nodes: [
      {
        '@type': 'Article',
        headline: myth.title,
        description: myth.description,
        inLanguage: 'es-ES',
        datePublished: myth.published,
        author: { '@id': ORGANIZATION_ID },
        publisher: { '@id': ORGANIZATION_ID },
      },
    ],
  });

  return (
    <div className="px-4 py-12 md:py-16">
      <JsonLd data={jsonLd} />
      <article className="mx-auto w-full max-w-3xl">
        <Link href={MYTHS_PAGE.path} className={`text-sm ${linkClass}`}>
          {MYTHS_PAGE.name}
        </Link>
        <h1 className="mt-3 font-display text-display-sm font-normal tracking-[-0.01em] text-balance text-ink md:text-display-md">
          {myth.title}
        </h1>
        <p className="mt-5 text-xl leading-relaxed text-ink">{answer}</p>
        <p className="mt-3 text-sm text-muted">
          Publicado el {longDate(myth.published)}
        </p>

        {children}

        <Section title="El informe de VeriTrust">
          <p>
            {isLongText
              ? `Escribimos un texto de prueba con estas afirmaciones y lo pasamos por VeriTrust el ${analyzedOn}.`
              : `Pasamos por VeriTrust la frase «${report.input_text}» el ${analyzedOn}.`}{' '}
            Este es el informe que generó, sin retoques.
          </p>
          {reportNote}
        </Section>
      </article>

      <div className="mt-8">
        <AnalysisResult result={report} isPublic titleLevel="h2" />
      </div>

      <div className="mx-auto mt-12 w-full max-w-3xl border-t border-line pt-8 text-center print:hidden">
        <AnalyzeCta />
        <p className="mt-5 text-sm text-muted">
          También puedes ver{' '}
          <Link href={MYTHS_PAGE.path} className={linkClass}>
            otros bulos de salud comprobados
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
