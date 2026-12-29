import type { ComponentProps } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import AnalysisResult from '@/components/AnalysisResult';
import { pickReportMessages } from '@/i18n/clientMessages';

// A report on a public page, which brings its texts so the other pages do not send them.
export default async function PublicReport(
  props: Pick<ComponentProps<typeof AnalysisResult>, 'result' | 'titleLevel'>
) {
  return (
    <NextIntlClientProvider messages={pickReportMessages(await getMessages())}>
      <AnalysisResult {...props} isPublic />
    </NextIntlClientProvider>
  );
}
