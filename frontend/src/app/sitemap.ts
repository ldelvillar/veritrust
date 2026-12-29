import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/seo';

const PATHS = [
  '/',
  '/ejemplo',
  '/bulos/azucar-hiperactividad',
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
