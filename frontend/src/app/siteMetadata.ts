import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { SITE_CONFIG } from '@/config/site';
import type { Locale } from '@/i18n/locales';
import { siteTexts, socialMetadata } from '@/lib/seo';

/** Metadata every page starts from, in the visitor's language. */
export async function siteMetadata(locale: Locale): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'site' });
  const title = `${t('metaTitle')} | ${SITE_CONFIG.name}`;
  const description = t('metaDescription');
  return {
    metadataBase: new URL(SITE_CONFIG.domain),
    title: { default: title, template: `%s | ${SITE_CONFIG.name}` },
    description,
    ...socialMetadata(title, description, undefined, await siteTexts(locale)),
    icons: {
      icon: [
        { url: '/favicon.ico', sizes: '32x32' },
        {
          url: '/images/logo-192x192.png',
          sizes: '192x192',
          type: 'image/png',
        },
      ],
      apple: { url: '/images/logo-180x180.png', sizes: '180x180' },
    },
  };
}
