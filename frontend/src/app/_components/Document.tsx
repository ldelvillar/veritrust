import { ClerkProvider } from '@clerk/nextjs';
import { NextIntlClientProvider, type Messages } from 'next-intl';
import { Onest, Instrument_Serif } from 'next/font/google';

import { AFTER_AUTH_URL, SIGN_IN_URL, SIGN_UP_URL } from '@/config/auth';
import { clerkLocalizations } from '@/config/clerkLocalizations';
import { clientEnv } from '@/env/client';
import '@/env/server';
import { getPathname } from '@/i18n/navigation';
import type { Locale } from '@/i18n/locales';
import '@/styles/globals.css';

const onest = Onest({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-onest',
  display: 'swap',
});

const instrumentSerif = Instrument_Serif({
  subsets: ['latin', 'latin-ext'],
  weight: ['400'],
  style: ['normal', 'italic'],
  variable: '--font-instrument',
  display: 'swap',
});

/** Some namespaces, each with some of its texts. */
type PartialMessages = {
  [Name in keyof Messages]?: Partial<Messages[Name]>;
};

interface DocumentProps {
  locale: Locale;
  /** The messages its client components use, which travel with every page. */
  messages: PartialMessages;
  children: React.ReactNode;
}

/** The HTML document and providers that the public site and the app share. */
export default function Document({
  locale,
  messages,
  children,
}: Readonly<DocumentProps>) {
  return (
    <html
      lang={locale}
      className={`${onest.variable} ${instrumentSerif.variable}`}
    >
      <body className="font-sans antialiased">
        <ClerkProvider
          publishableKey={clientEnv.clerkPublishableKey}
          localization={clerkLocalizations[locale]}
          appearance={{ cssLayerName: 'clerk' }}
          signInUrl={SIGN_IN_URL}
          signUpUrl={SIGN_UP_URL}
          signInFallbackRedirectUrl={AFTER_AUTH_URL}
          signUpFallbackRedirectUrl={AFTER_AUTH_URL}
          afterSignOutUrl={getPathname({ locale, href: '/' })}
        >
          <NextIntlClientProvider locale={locale} messages={messages}>
            {children}
          </NextIntlClientProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
