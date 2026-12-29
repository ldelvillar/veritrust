import type { Metadata } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import { Onest, Instrument_Serif } from 'next/font/google';
import { clientEnv } from '@/env/client';
import '@/env/server';
import { SITE_CONFIG } from '@/config/site';
import { AFTER_AUTH_URL, SIGN_IN_URL, SIGN_UP_URL } from '@/config/auth';
import { clerkLocalization } from '@/config/clerk';
import { socialMetadata } from '@/lib/seo';
import '@/styles/globals.css';

const onest = Onest({
  subsets: ['latin'],
  variable: '--font-onest',
  display: 'swap',
});

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: ['400'],
  style: ['normal', 'italic'],
  variable: '--font-instrument',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_CONFIG.domain),
  title: {
    default: SITE_CONFIG.seo.defaultTitle,
    template: `%s | ${SITE_CONFIG.name}`,
  },
  description: SITE_CONFIG.seo.defaultDescription,
  ...socialMetadata(
    SITE_CONFIG.seo.defaultTitle,
    SITE_CONFIG.seo.defaultDescription
  ),
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '32x32' },
      { url: '/images/logo-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: { url: '/images/logo-180x180.png', sizes: '180x180' },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${onest.variable} ${instrumentSerif.variable}`}>
      <body className="font-sans antialiased">
        <ClerkProvider
          publishableKey={clientEnv.clerkPublishableKey}
          localization={clerkLocalization}
          appearance={{ cssLayerName: 'clerk' }}
          signInUrl={SIGN_IN_URL}
          signUpUrl={SIGN_UP_URL}
          signInFallbackRedirectUrl={AFTER_AUTH_URL}
          signUpFallbackRedirectUrl={AFTER_AUTH_URL}
        >
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
