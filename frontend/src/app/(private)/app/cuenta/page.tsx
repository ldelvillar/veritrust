import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import type { HistoryPayload } from '@/lib/historyQuery';
import { fetchJsonServer } from '@/lib/serverApi';

import CuentaClient from './CuentaClient';

export async function generateMetadata(): Promise<Metadata> {
  const [t, tSidebar] = await Promise.all([
    getTranslations('account'),
    getTranslations('sidebar'),
  ]);
  return { title: tSidebar('account'), description: t('metaDescription') };
}

export const dynamic = 'force-dynamic';

const COUNT_PATH =
  '/history?page=1&page_size=1&source_type=all&verdict=all&status=all&date_range=all';

export default async function CuentaPage() {
  const data = await fetchJsonServer<HistoryPayload>(COUNT_PATH);
  const initialCount = typeof data?.count === 'number' ? data.count : 0;

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-8 md:px-6 lg:py-10">
      <CuentaClient initialCount={initialCount} />
    </section>
  );
}
