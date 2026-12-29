import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { INITIAL_HISTORY_PATH, type HistoryPayload } from '@/lib/historyQuery';
import { fetchJsonServer } from '@/lib/serverApi';

import HistorialClient from './HistorialClient';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('history');
  return { title: t('metaTitle'), description: t('metaDescription') };
}

export const dynamic = 'force-dynamic';

export default async function HistorialPage() {
  const initialData =
    await fetchJsonServer<HistoryPayload>(INITIAL_HISTORY_PATH);

  return (
    <section className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-8 md:px-6 lg:py-10">
      <HistorialClient initialData={initialData} />
    </section>
  );
}
