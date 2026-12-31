import { useTranslations } from 'next-intl';
import PageHeader from '@/components/PageHeader';

function Sk({ className }: { className: string }) {
  return <span className={`skeleton block rounded-lg ${className}`} />;
}

const CARD = 'rounded-2xl border border-line bg-card shadow-sm';
const ROW = 'grid gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]';

function SkCard({ rows }: { rows: number }) {
  return (
    <div className={`${CARD} p-5`}>
      <Sk className="mb-4 h-5 w-32" />
      <div className="divide-y divide-line">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3 py-3">
            <Sk className="h-4 flex-1" />
            <Sk className="h-4 w-8" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Loading() {
  const t = useTranslations('dashboard');
  return (
    <section className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 py-8 md:px-6 lg:py-10">
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        subtitle={t('subtitle')}
      />
      <p role="status" className="sr-only">
        {t('loading')}
      </p>

      <div className={`${CARD} grid grid-cols-2 xl:grid-cols-4`}>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2.5 px-5 py-4">
            <Sk className="h-4 w-3/5" />
            <Sk className="h-7 w-16" />
          </div>
        ))}
      </div>

      <div className={ROW}>
        <div className={`${CARD} divide-y divide-line`}>
          <div className="p-5">
            <Sk className="h-5 w-40" />
          </div>
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 px-5 py-3.5">
              <span className="skeleton block size-10 shrink-0 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Sk className="h-4 w-3/5" />
                <Sk className="h-3 w-24" />
              </div>
              <Sk className="h-6 w-16" />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-5">
          <SkCard rows={4} />
          <SkCard rows={3} />
        </div>
      </div>

      <div className={ROW}>
        <div className={`${CARD} @container p-5`}>
          <Sk className="mb-6 h-5 w-40" />
          <div className="grid gap-6 @lg:grid-cols-2">
            <Sk className="h-56" />
            <Sk className="h-56" />
          </div>
        </div>
        <SkCard rows={5} />
      </div>
    </section>
  );
}
