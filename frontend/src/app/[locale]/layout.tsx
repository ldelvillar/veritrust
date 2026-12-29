import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getMessages, setRequestLocale } from 'next-intl/server';

import Document from '@/app/_components/Document';
import RememberLocale from '@/app/_components/RememberLocale';
import { siteMetadata } from '@/app/siteMetadata';
import { DEFAULT_LOCALE, isLocale, LOCALES } from '@/i18n/locales';
import { pickClientMessages } from '@/i18n/clientMessages';

interface LocaleLayoutProps {
  params: Promise<{ locale: string }>;
  children: React.ReactNode;
}

export function generateStaticParams() {
  return LOCALES.map(locale => ({ locale }));
}

export async function generateMetadata({
  params,
}: LocaleLayoutProps): Promise<Metadata> {
  const { locale } = await params;
  return siteMetadata(isLocale(locale) ? locale : DEFAULT_LOCALE);
}

export default async function LocaleLayout({
  params,
  children,
}: LocaleLayoutProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);

  return (
    <Document
      locale={locale}
      messages={pickClientMessages(await getMessages())}
    >
      <RememberLocale locale={locale} />
      {children}
    </Document>
  );
}
