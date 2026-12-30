import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  output: 'standalone',
  rewrites: async () => ({
    beforeFiles: [],
    // A file that doesn't exist skips the proxy, so its name would be taken for a language.
    afterFiles: [
      { source: '/:file([^/]*\\..*)', destination: '/es/not-found' },
      {
        source: '/:folder([^/]*\\.[^/]*)/:path*',
        destination: '/es/not-found',
      },
    ],
    fallback: [],
  }),
};

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

export default withNextIntl(nextConfig);
