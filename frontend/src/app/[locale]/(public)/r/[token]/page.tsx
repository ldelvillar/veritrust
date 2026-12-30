import type { Metadata } from 'next';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';

import PublicButton from '@/components/PublicButton';
import { displayHostname } from '@/components/analysis-result/format';
import { ApiError } from '@/lib/apiClient';
import { OPEN_GRAPH_LOCALE } from '@/lib/seo';
import { fetchPublicJsonServer } from '@/lib/serverApi';
import type { paths } from '@/types/api';
import PublicReport from '../../_components/PublicReport';

export const dynamic = 'force-dynamic';

type SharedReport =
  paths['/shared/{token}']['get']['responses']['200']['content']['application/json'];

interface PageProps {
  params: Promise<{ token: string }>;
}

// User reports are never indexed.
const NO_INDEX = { index: false, follow: false } as const;

// cache() dedupes the request between generateMetadata and the page within one render.
const getReport = cache(async (token: string): Promise<SharedReport | null> => {
  try {
    return await fetchPublicJsonServer<SharedReport>(`/shared/${token}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
});

// Trim the text to one readable line for the preview description.
function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

// Analyzed subject (domain, file or text snippet) for context.
function analyzedSubject(report: SharedReport): string | null {
  if (report.source_type === 'url' && report.input_url) {
    return displayHostname(report.input_url);
  }
  if (report.source_type === 'file' && report.file_filename) {
    return report.file_filename;
  }
  if (report.input_text) return truncate(report.input_text, 100);
  return null;
}

function buildDescription(
  report: SharedReport,
  verdictText: string,
  about: string
): string {
  const subject = analyzedSubject(report);
  const lead = subject ? `«${subject}» — ${verdictText}.` : `${verdictText}.`;
  return `${lead} ${about}`;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { token } = await params;
  const t = await getTranslations('shared');
  const tReport = await getTranslations('report');

  let report: SharedReport | null;
  try {
    report = await getReport(token);
  } catch {
    // If the backend fails while rendering metadata, the page's <head> must not break.
    report = null;
  }

  if (!report) {
    return {
      title: t('title'),
      description: t('description'),
      robots: NO_INDEX,
    };
  }

  const verdictText = tReport(`content.${report.verdict}`);
  const score = report.credibility;
  const headline =
    score != null ? `${verdictText} · ${score}/100` : verdictText;
  const description = buildDescription(report, verdictText, t('about'));

  return {
    title: headline,
    description,
    robots: NO_INDEX,
    openGraph: {
      title: headline,
      description,
      siteName: 'VeriTrust',
      type: 'article',
      locale: OPEN_GRAPH_LOCALE[await getLocale()],
    },
    twitter: {
      card: 'summary_large_image',
      title: headline,
      description,
    },
  };
}

export default async function SharedReportPage({ params }: PageProps) {
  const { token } = await params;

  const data = await getReport(token);
  if (!data) notFound();
  const t = await getTranslations('shared');

  return (
    <div className="flex flex-1 flex-col px-4 py-8 md:py-10">
      <div className="mx-auto mb-6 flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white px-5 py-4 shadow-sm">
        <p className="text-sm font-semibold text-body">
          {t.rich('banner', {
            b: chunks => (
              <span className="font-bold text-primary">{chunks}</span>
            ),
          })}
        </p>
        <PublicButton href="/">{t('cta')}</PublicButton>
      </div>
      <PublicReport result={data} />
    </div>
  );
}
