import type { MetadataRoute } from 'next';
import { SITE_CONFIG } from '@/config/site';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_CONFIG.seo.defaultTitle,
    short_name: SITE_CONFIG.name,
    description: SITE_CONFIG.seo.defaultDescription,
    lang: 'es',
    start_url: '/',
    display: 'browser',
    // Literal brand colours, since a manifest cannot resolve CSS tokens.
    background_color: '#faf9f5',
    theme_color: '#0c4f52',
    icons: [
      { src: '/images/logo-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: '/images/logo-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
