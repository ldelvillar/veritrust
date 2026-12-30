import { useTranslations } from 'next-intl';
import { SOURCES, SOURCE_NAME, SOURCE_USE } from '@/lib/sources';
import { container } from './container';

export default function Sources() {
  const t = useTranslations('home');

  return (
    <section
      aria-labelledby="sources-title"
      className="bg-white py-24 max-md:py-18"
    >
      <div
        className={`${container} grid items-start gap-9 lg:grid-cols-[5fr_7fr] lg:gap-20`}
      >
        <div>
          <h2
            id="sources-title"
            className="max-w-150 font-display text-display-sm font-normal tracking-[-0.005em] text-balance text-ink md:text-display-md"
          >
            {t('sourcesTitle')}
          </h2>
          <p className="mt-5 max-w-120 text-base leading-relaxed text-muted">
            {t('sourcesIntro')}
          </p>
        </div>
        <ul className="divide-y divide-line-strong border-y border-line-strong">
          {SOURCES.map(database => (
            <li
              key={database}
              className="grid gap-x-6 gap-y-1 py-5 sm:grid-cols-[11rem_1fr] sm:items-baseline"
            >
              <p className="text-lg leading-snug font-semibold text-ink">
                {SOURCE_NAME[database]}
              </p>
              <p className="text-base text-muted">
                {t(`sourceUse.${SOURCE_USE[database]}`)} ·{' '}
                {t(`sourceOwner.${database}`)}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
