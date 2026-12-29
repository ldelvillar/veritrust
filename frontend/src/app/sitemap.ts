import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/seo';
import { MYTHS, MYTHS_PAGE } from './(public)/bulos/myths';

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
  return PATHS.map(path => ({ url: absoluteUrl(path) }));
}
