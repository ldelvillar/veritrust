import { useFormatter, useTranslations } from 'next-intl';
import CodeIcon from '@/assets/Code';
import ListIcon from '@/assets/List';
import LockIcon from '@/assets/Lock';
import DocumentIcon from '@/assets/Document';
import McpIcon from '@/assets/Mcp';
import UserIcon from '@/assets/User';
import { sourceValues } from '@/lib/sources';
import { container } from './container';

const features = [
  { id: 'sources', Icon: DocumentIcon },
  { id: 'audit', Icon: ListIcon },
  { id: 'privacy', Icon: LockIcon },
  { id: 'api', Icon: CodeIcon },
  { id: 'support', Icon: UserIcon },
  { id: 'mcp', Icon: McpIcon },
] as const;

export default function Features() {
  const t = useTranslations('home.features');
  const sources = sourceValues(useFormatter());

  return (
    <section id="features" className="bg-surface py-24 max-md:py-18">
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
        <div className="grid gap-5.5 md:grid-cols-2 lg:grid-cols-3">
          {features.map(feat => (
            <article
              key={feat.id}
              className="group relative overflow-hidden rounded-2xl border border-line bg-white px-6.5 py-7 shadow-[0_1px_2px_rgba(18,33,31,0.05),0_4px_14px_rgba(18,33,31,0.04)] transition duration-220 ease-in-out hover:-translate-y-1 hover:border-primary-soft hover:shadow-[0_1px_2px_rgba(18,33,31,0.05),0_10px_30px_rgba(18,33,31,0.06)]"
            >
              <div className="relative z-2 mb-4.5 grid size-12.5 place-items-center rounded-xl bg-primary-soft text-primary transition duration-220 ease-in-out group-hover:-translate-y-0.5">
                <feat.Icon className="size-5.75" />
              </div>
              <h3 className="relative z-2 mb-2 text-lg font-semibold text-ink">
                {t(`${feat.id}.title`)}
              </h3>
              <p className="relative z-2 text-sm leading-[1.55] text-muted">
                {t(`${feat.id}.text`, sources)}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
