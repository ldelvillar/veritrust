import { useTranslations } from 'next-intl';
import BuildingIcon from '@/assets/Building';
import CheckIcon from '@/assets/Check';
import NewspaperIcon from '@/assets/Newspaper';
import { container } from './container';

const useCases = [
  { id: 'press', Icon: NewspaperIcon },
  { id: 'health', Icon: BuildingIcon },
] as const;

const ITEMS = ['item1', 'item2', 'item3'] as const;

export default function UseCases() {
  const t = useTranslations('home.useCases');

  return (
    <section id="casos" className="bg-surface py-24 max-md:py-18">
      <div className={container}>
        <div className="mx-auto mb-14 max-w-170 text-center">
          <span className="text-sm font-extrabold tracking-[0.12em] text-primary uppercase">
            {t('eyebrow')}
          </span>
          <h2 className="my-4 font-display text-display-sm font-normal tracking-[-0.005em] text-ink md:text-display-md">
            {t('title')}
          </h2>
          <p className="text-lg leading-relaxed text-muted">{t('intro')}</p>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          {useCases.map(uc => (
            <article
              key={uc.id}
              className="rounded-2xl border border-line bg-white p-8.5"
            >
              <div className="mb-5 grid size-12.5 place-items-center rounded-xl bg-primary-soft text-primary">
                <uc.Icon className="size-6" />
              </div>
              <h3 className="mb-3 text-2xl font-semibold text-ink">
                {t(`${uc.id}.title`)}
              </h3>
              <p className="mb-4.5 text-sm leading-relaxed text-muted">
                {t(`${uc.id}.text`)}
              </p>
              <ul className="flex flex-col gap-2.5">
                {ITEMS.map(item => (
                  <li
                    key={item}
                    className="flex items-center gap-2.5 text-sm font-medium text-body"
                  >
                    <CheckIcon className="size-4.25 shrink-0 text-verdict-real-ink" />
                    {t(`${uc.id}.${item}`)}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
