import type { MetadataRoute } from 'next';
import { LOCALES } from '@/i18n/locales';
import { isSpanishOnly } from '@/i18n/paths';
import { absoluteUrl, languageUrls, localizedUrl } from '@/lib/seo';
import { MYTHS, MYTHS_PAGE } from './[locale]/(public)/(spanish)/bulos/myths';

const PATHS = [
  '/',
  '/ejemplo',
  MYTHS_PAGE.path,
  ...Object.values(MYTHS).map(myth => myth.path),
  '/demo',
  '/contacto',
  '/aviso-legal',
  '/terminos-y-condiciones',
  '/politica-de-privacidad',
];

// No lastModified, since the build date is not when a page changed and Google ignores dates it finds unreliable.
export default function sitemap(): MetadataRoute.Sitemap {
  return PATHS.flatMap(path =>
    isSpanishOnly(path)
      ? [{ url: absoluteUrl(path) }]
      : LOCALES.map(locale => ({
          url: localizedUrl(path, locale),
          alternates: { languages: languageUrls(path) },
        }))
  );
}
