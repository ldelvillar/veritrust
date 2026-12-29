import type { Metadata } from 'next';
import { SITE_CONFIG } from '@/config/site';

interface PublicPage {
  /** Path from the root, such as `/contacto`. */
  path: string;
  title: string;
  description: string;
}

type JsonLdNode = Record<string, unknown>;

const { domain, name, seo } = SITE_CONFIG;

export const ORGANIZATION_ID = `${domain}/#organization`;
const WEBSITE_ID = `${domain}/#website`;

export const absoluteUrl = (path: string) =>
  path === '/' ? domain : `${domain}${path}`;

/** Open Graph and Twitter previews, repeated whole because Next.js replaces a parent's instead of merging it. */
export function socialMetadata(
  title: string,
  description: string,
  url?: string
): Pick<Metadata, 'openGraph' | 'twitter'> {
  return {
    openGraph: {
      title,
      description,
      url,
      siteName: name,
      type: 'website',
      locale: 'es_ES',
      images: [seo.image],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [seo.image],
    },
  };
}

/** Search and social metadata of an indexable page, which Next.js would otherwise share with the home page's. */
export function publicMetadata({
  path,
  title,
  description,
}: PublicPage): Metadata {
  const url = absoluteUrl(path);
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
    ...socialMetadata(`${title} | ${name}`, description, url),
  };
}

/** Structured data of a page, always carrying the site and organization that its nodes point to. */
export function pageJsonLd(
  { path, title, description }: PublicPage,
  {
    type = 'WebPage',
    breadcrumb = title,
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
  const url = absoluteUrl(path);
  // The home page is the root, so it has no trail.
  const trail = path !== '/' && {
    '@type': 'BreadcrumbList',
    '@id': `${url}#breadcrumb`,
    itemListElement: [
      { name: 'Inicio', item: domain },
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
        description: seo.defaultDescription,
        inLanguage: 'es-ES',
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
        inLanguage: 'es-ES',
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
