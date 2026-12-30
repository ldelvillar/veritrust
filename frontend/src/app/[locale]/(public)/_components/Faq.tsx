import { useFormatter, useTranslations } from 'next-intl';
import LocaleLink from '@/components/LocaleLink';
import MinusIcon from '@/assets/Minus';
import PlusIcon from '@/assets/Plus';
import { sourceValues } from '@/lib/sources';
import { container } from './container';

export const FAQ_IDS = [
  'what',
  'how',
  'formats',
  'accuracy',
  'privacy',
  'free',
] as const;

export default function Faq() {
  const t = useTranslations('home');
  const sources = sourceValues(useFormatter());

  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="bg-surface py-24 max-md:py-18"
    >
      <div
        className={`${container} grid items-start gap-9 lg:grid-cols-[5fr_7fr] lg:gap-20`}
      >
        <div className="lg:sticky lg:top-28">
          <h2
            id="faq-title"
            className="max-w-150 font-display text-display-sm font-normal tracking-[-0.005em] text-balance text-ink md:text-display-md"
          >
            {t('faqTitle')}
          </h2>
          <p className="mt-5 text-base text-muted">
            {t('faqOther')}{' '}
            <LocaleLink
              href="/contacto"
              className="font-semibold text-primary underline underline-offset-2 hover:text-primary-strong"
            >
              {t('faqWrite')}
            </LocaleLink>
          </p>
        </div>
        <div className="divide-y divide-line-strong border-y border-line-strong">
          {FAQ_IDS.map((id, index) => (
            <details key={id} open={index === 0} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5.5 text-lg leading-snug font-semibold text-ink transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                {t(`faq.${id}.q`)}
                <PlusIcon
                  aria-hidden="true"
                  className="size-5 shrink-0 text-primary group-open:hidden"
                />
                <MinusIcon
                  aria-hidden="true"
                  className="hidden size-5 shrink-0 text-primary group-open:block"
                />
              </summary>
              <div className="max-w-170 pb-7 text-base leading-relaxed text-body md:pr-11 [&_strong]:font-semibold [&_strong]:text-ink">
                {t.rich(`faq.${id}.a`, {
                  ...sources,
                  b: chunks => <strong>{chunks}</strong>,
                })}
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
