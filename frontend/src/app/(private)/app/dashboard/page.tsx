import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import PageHeader from '@/components/PageHeader';
import UpgradePrompt from '@/components/UpgradePrompt';
import { fetchJsonServer, fetchPlanServer } from '@/lib/serverApi';
import type { paths } from '@/types/api';

import DashboardClient from './DashboardClient';
import { SUMMARY_PATH } from './_components/summaryPath';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('dashboard');
  return { title: t('title') };
}

export const dynamic = 'force-dynamic';

type DashboardPayload =
  paths['/dashboard/summary']['get']['responses']['200']['content']['application/json'];

export default async function DashboardPage() {
  const t = await getTranslations('dashboard');
  const plan = await fetchPlanServer();
  // Without a dashboard in the Plan the API is not called, so the user sees the invitation, not a 403.
  const initialData = plan.limits.dashboard
    ? await fetchJsonServer<DashboardPayload>(SUMMARY_PATH)
    : null;

  return (
    <section className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 py-8 md:px-6 lg:py-10">
      {initialData ? (
        <DashboardClient initialData={initialData} />
      ) : (
        <>
          <PageHeader
            eyebrow={t('eyebrow')}
            title={t('title')}
            subtitle={t('subtitle')}
          />
          <UpgradePrompt title={t('lockedTitle')} className="py-12">
            {t('lockedText')}
          </UpgradePrompt>
        </>
      )}
    </section>
  );
}
