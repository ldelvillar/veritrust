import { useTranslations } from 'next-intl';
import Button from '@/components/Button';
import NewIcon from '@/assets/New';
import HistoryIcon from '@/assets/History';

export default function AppNotFound() {
  const t = useTranslations('appNotFound');
  const tDashboard = useTranslations('dashboard');
  const radius = 78;
  const circumference = 2 * Math.PI * radius;
  const dash = 14;

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-5 py-8 min-[881px]:px-12 min-[881px]:py-14">
      <div className="animate-fade-in flex w-full flex-col items-center">
        <div className="flex w-full max-w-210 flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-[0_1px_2px_rgba(18,33,31,0.05),0_10px_30px_rgba(18,33,31,0.06)] min-[1180px]:flex-row">
          <div className="flex flex-col items-center justify-center gap-3.5 border-b border-line bg-surface-subtle px-5 py-7 min-[1180px]:basis-68 min-[1180px]:border-r min-[1180px]:border-b-0 min-[1180px]:py-8.5">
            <div className="relative size-43">
              <svg
                width="172"
                height="172"
                viewBox="0 0 172 172"
                className="animate-spin-slow"
                aria-hidden="true"
              >
                <circle
                  cx="86"
                  cy="86"
                  r={radius}
                  fill="none"
                  stroke="var(--color-line)"
                  strokeWidth="9"
                />
                <circle
                  cx="86"
                  cy="86"
                  r={radius}
                  fill="none"
                  stroke="var(--color-verdict-uncertain)"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={`${dash} ${circumference / 8 - dash}`}
                  opacity={0.85}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="font-display text-display-lg leading-none font-normal tracking-[0.01em] text-ink">
                  404
                </span>
              </div>
            </div>
            <div className="text-center">
              <div className="text-xs font-extrabold tracking-[0.12em] text-faint uppercase">
                {tDashboard('trendCredibility')}
              </div>
              <div className="mt-0.75 text-sm font-bold text-body">
                {t('noData')}
              </div>
            </div>
          </div>
          <div className="min-w-0 flex-1 px-5.5 py-6.5 min-[1180px]:px-9.5 min-[1180px]:pt-9.5 min-[1180px]:pb-8.5">
            <h1 className="mb-2.5 font-display text-3xl leading-[1.1] font-normal tracking-[-0.015em] text-balance text-ink min-[1180px]:text-display-md">
              {t('title')}
            </h1>
            <p className="mb-6.5 max-w-[38ch] text-sm leading-relaxed text-muted">
              {t('text')}
            </p>
            <div className="flex flex-wrap gap-2.5">
              <Button href="/app/analisis" size="lg">
                <NewIcon /> {t('analyze')}
              </Button>
              <Button href="/app/historial" variant="soft" size="lg">
                <HistoryIcon /> {t('myAnalyses')}
              </Button>
            </div>
          </div>
        </div>
        <p className="mt-8.5 text-xs font-bold tracking-[0.11em] text-faint uppercase">
          {t('footer')}
        </p>
      </div>
    </div>
  );
}
