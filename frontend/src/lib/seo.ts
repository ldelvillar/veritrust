import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { SITE_CONFIG } from '@/config/site';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/i18n/locales';
import { getPathname } from '@/i18n/navigation';

const { domain, name, seo } = SITE_CONFIG;

// Territory each language is announced with to social networks.
export const OPEN_GRAPH_LOCALE: Record<Locale, string> = {
  es: 'es_ES',
  en: 'en_US',
  de: 'de_DE',
  fr: 'fr_FR',
  it: 'it_IT',
  nl: 'nl_NL',
  nb: 'nb_NO',
  da: 'da_DK',
  sv: 'sv_SE',
  pl: 'pl_PL',
};

/** The site's own texts that metadata repeats, in one language. */
interface SiteTexts {
  locale: Locale;
  home: string;
  description: string;
  imageAlt: string;
}

const SPANISH_SITE: SiteTexts = {
  locale: DEFAULT_LOCALE,
  home: 'Inicio',
  description: seo.defaultDescription,
  imageAlt: seo.image.alt,
};

interface PublicPage {
  /** Path from the root, such as `/contacto`. */
  path: string;
  title: string;
  description: string;
  /** Set on pages that exist in every language, as the rest are only in Spanish. */
  site?: SiteTexts;
}

type JsonLdNode = Record<string, unknown>;

export const ORGANIZATION_ID = `${domain}/#organization`;
const WEBSITE_ID = `${domain}/#website`;

export const absoluteUrl = (path: string) =>
  path === '/' ? domain : `${domain}${path}`;

/** A public address in one language, where Spanish has no prefix. */
export const localizedUrl = (path: string, locale: Locale) =>
  absoluteUrl(getPathname({ href: path, locale }));

/** Every language's address of a page, for search engines to offer each reader theirs. */
export function languageUrls(path: string): Record<string, string> {
  return {
    ...Object.fromEntries(
      LOCALES.map(locale => [locale, localizedUrl(path, locale)])
    ),
    'x-default': localizedUrl(path, DEFAULT_LOCALE),
  };
}

export async function siteTexts(locale: Locale): Promise<SiteTexts> {
  const t = await getTranslations({ locale, namespace: 'site' });
  return {
    locale,
    home: t('home'),
    description: t('metaDescription'),
    imageAlt: t('imageAlt'),
  };
}

const pageUrl = ({ path, site }: PublicPage) =>
  site ? localizedUrl(path, site.locale) : absoluteUrl(path);

/** Open Graph and Twitter previews, repeated whole because Next.js replaces a parent's instead of merging it. */
export function socialMetadata(
  title: string,
  description: string,
  url?: string,
  { locale, imageAlt }: SiteTexts = SPANISH_SITE
): Pick<Metadata, 'openGraph' | 'twitter'> {
  return {
    openGraph: {
      title,
      description,
      url,
      siteName: name,
      type: 'website',
      locale: OPEN_GRAPH_LOCALE[locale],
      images: [{ ...seo.image, alt: imageAlt }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [{ ...seo.image, alt: imageAlt }],
    },
  };
}

/** Search and social metadata of an indexable page, which Next.js would otherwise share with the home page's. */
export function publicMetadata(page: PublicPage): Metadata {
  const { path, title, description, site } = page;
  const url = pageUrl(page);
  return {
    title,
    description,
    alternates: {
      canonical: url,
      ...(site && { languages: languageUrls(path) }),
    },
    robots: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
    ...socialMetadata(`${title} | ${name}`, description, url, site),
  };
}

/** Structured data of a page, always carrying the site and organization that its nodes point to. */
export function pageJsonLd(
  publicPage: PublicPage,
  {
    type = 'WebPage',
    breadcrumb = publicPage.title,
    parent,
    page = {},
    nodes = [],
  }: {
    type?: string;
    /** Short name of the page in its breadcrumb, if not its title. */
    breadcrumb?: string;
    /** Page between the home page and this one in the breadcrumb. */
    parent?: { name: string; path: string };
    page?: JsonLdNode;
    nodes?: JsonLdNode[];
  } = {}
): JsonLdNode {
  const { path, title, description, site = SPANISH_SITE } = publicPage;
  const url = pageUrl(publicPage);
  const inLanguage = OPEN_GRAPH_LOCALE[site.locale].replace('_', '-');
  // The home page is the root, so it has no trail.
  const trail = path !== '/' && {
    '@type': 'BreadcrumbList',
    '@id': `${url}#breadcrumb`,
    itemListElement: [
      { name: site.home, item: localizedUrl('/', site.locale) },
      ...(parent
        ? [{ name: parent.name, item: absoluteUrl(parent.path) }]
        : []),
      { name: breadcrumb, item: url },
    ].map((step, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      ...step,
    })),
  };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': WEBSITE_ID,
        url: domain,
        name,
        description: site.description,
        inLanguage,
        publisher: { '@id': ORGANIZATION_ID },
      },
      {
        '@type': 'Organization',
        '@id': ORGANIZATION_ID,
        name,
        url: domain,
        logo: {
          '@type': 'ImageObject',
          url: `${domain}${seo.logo.url}`,
          width: seo.logo.size,
          height: seo.logo.size,
        },
        email: SITE_CONFIG.email,
        telephone: SITE_CONFIG.phone,
      },
      {
        '@type': type,
        '@id': `${url}#webpage`,
        url,
        name: title,
        description,
        inLanguage,
        isPartOf: { '@id': WEBSITE_ID },
        publisher: { '@id': ORGANIZATION_ID },
        ...(trail && { breadcrumb: { '@id': trail['@id'] } }),
        ...page,
      },
      ...(trail ? [trail] : []),
      ...nodes,
    ],
  };
}
