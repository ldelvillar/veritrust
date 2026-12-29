import { notFound } from 'next/navigation';

import { DEFAULT_LOCALE } from '@/i18n/locales';

/** Pages that exist only in Spanish, so any other language's address is a 404. */
export default async function SpanishLayout({
  params,
  children,
}: Readonly<{
  params: Promise<{ locale: string }>;
  children: React.ReactNode;
}>) {
  const { locale } = await params;
  if (locale !== DEFAULT_LOCALE) notFound();
  return children;
}
