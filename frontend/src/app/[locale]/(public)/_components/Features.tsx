import { useTranslations } from 'next-intl';
import CodeIcon from '@/assets/Code';
import LockIcon from '@/assets/Lock';
import DocumentIcon from '@/assets/Document';
import UserIcon from '@/assets/User';
import { container } from './container';

const features = [
  { id: 'sources', Icon: DocumentIcon },
  { id: 'privacy', Icon: LockIcon },
  { id: 'api', Icon: CodeIcon },
  { id: 'support', Icon: UserIcon },
] as const;

export default function Features() {
  const t = useTranslations('home.features');

  return (
    <section id="features" className="bg-surface py-24 max-md:py-18">
      <div className={container}>
        <div className="mx-auto mb-14 max-w-170 text-center">
          <h2 className="mb-4 font-display text-display-sm font-normal tracking-[-0.005em] text-balance text-ink md:text-display-md">
            {t('title')}
          </h2>
          <p className="text-lg leading-relaxed text-balance text-muted">
            {t('intro')}
          </p>
        </div>
        <div className="grid gap-x-10 sm:max-xl:grid-cols-2 xl:grid-cols-4 xl:gap-x-0 xl:divide-x xl:divide-line-strong">
          {features.map(({ id, Icon }) => (
            <article
              key={id}
              className="border-line-strong max-xl:border-t max-xl:py-8 xl:px-8 xl:first:pl-0 xl:last:pr-0"
            >
              <Icon aria-hidden="true" className="mb-5 size-7 text-primary" />
              <h3 className="mb-2 text-lg font-semibold text-ink">
                {t(`${id}.title`)}
              </h3>
              <p className="text-base leading-relaxed text-muted">
                {t(`${id}.text`)}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
