import type { Metadata } from 'next';
import { getLocale, getMessages } from 'next-intl/server';

import Document from '@/app/_components/Document';
import { pickAppMessages } from '@/i18n/clientMessages';
import { siteMetadata } from '@/app/siteMetadata';

export async function generateMetadata(): Promise<Metadata> {
  return siteMetadata(await getLocale());
}

export default async function PrivateLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <Document
      locale={await getLocale()}
      messages={pickAppMessages(await getMessages())}
    >
      {children}
    </Document>
  );
}
