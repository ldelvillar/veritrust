import { useTranslations } from 'next-intl';
import { container } from './container';

const databases = ['PubMed', 'Europe PMC', 'openFDA', 'AEMPS'];

export default function Sources() {
  const t = useTranslations('home');

  return (
    <section
      aria-label={t('sourcesLabel')}
      className="border-b border-line bg-white py-9.5"
    >
      <div className={container}>
        <p className="mb-5 text-center text-sm font-bold tracking-[0.08em] text-faint uppercase">
          {t('sourcesTitle')}
        </p>
        <ul className="flex flex-wrap items-center justify-center gap-x-12 gap-y-3 text-xl font-semibold text-muted">
          {databases.map(name => (
            <li key={name}>{name}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
