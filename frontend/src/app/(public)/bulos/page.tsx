import type { Metadata } from 'next';
import Link from 'next/link';

import JsonLd from '@/components/JsonLd';
import { pageJsonLd, publicMetadata } from '@/lib/seo';
import AnalyzeCta from './_components/AnalyzeCta';
import { MYTHS, MYTHS_PAGE } from './myths';

export const metadata: Metadata = publicMetadata(MYTHS_PAGE);

const jsonLd = pageJsonLd(MYTHS_PAGE, {
  type: 'CollectionPage',
  breadcrumb: MYTHS_PAGE.name,
});

export default function BulosPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 md:py-16">
      <JsonLd data={jsonLd} />
      <h1 className="font-display text-display-sm font-normal tracking-[-0.01em] text-balance text-ink md:text-display-md">
        {MYTHS_PAGE.title}
      </h1>
      <p className="mt-5 text-xl leading-relaxed text-ink">
        Cada página responde a una afirmación con los estudios enlazados y
        muestra, sin retoques, el informe que generó VeriTrust.
      </p>

      <ul className="mt-10 divide-y divide-line border-y border-line">
        {Object.values(MYTHS).map(({ path, title, description }) => (
          <li key={path} className="py-6">
            <h2 className="text-xl font-bold">
              <Link
                href={path}
                className="text-ink underline-offset-4 hover:text-primary-strong hover:underline"
              >
                {title}
              </Link>
            </h2>
            <p className="mt-2 leading-relaxed text-body">{description}</p>
          </li>
        ))}
      </ul>

      <p className="mt-6 leading-relaxed text-body">
        El{' '}
        <Link
          href="/ejemplo"
          className="font-medium text-primary underline underline-offset-2 hover:text-primary-strong"
        >
          informe de ejemplo
        </Link>{' '}
        analiza otra afirmación muy repetida: que la vitamina C previene el
        resfriado.
      </p>

      <div className="mt-12 text-center">
        <AnalyzeCta />
      </div>
    </div>
  );
}
