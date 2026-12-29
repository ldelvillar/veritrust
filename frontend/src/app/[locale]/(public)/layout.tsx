import { setRequestLocale } from 'next-intl/server';

import RememberLocale from '@/app/_components/RememberLocale';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import type { Locale } from '@/i18n/locales';

export default async function PublicLayout({
  params,
  children,
}: Readonly<{
  params: Promise<{ locale: string }>;
  children: React.ReactNode;
}>) {
  // The layout above answers 404 for a language that doesn't exist.
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);

  return (
    <div className="relative flex min-h-screen flex-col bg-surface-subtle bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(227,238,237,0.5),rgba(255,255,255,0.9))]">
      {/* Not in the layout above, since a 404 says nothing about the language its reader wants. */}
      <RememberLocale locale={locale} />
      <Header />
      <main className="flex flex-1 flex-col">{children}</main>
      <Footer />
    </div>
  );
}
