import { useTranslations } from 'next-intl';
import { PAGE_BLEED } from '@/components/analysis-result/ReportTitleBar';

// Shimmering skeleton bar, whose height and radius each caller sets.
function Bone({ className }: { className: string }) {
  return <span className={`skeleton block ${className}`} />;
}

export default function Loading() {
  const t = useTranslations('analysis');

  return (
    <div
      role="status"
      aria-busy="true"
      className="flex flex-1 flex-col px-4 py-8 md:py-10"
    >
      <span className="sr-only">{t('loading')}</span>
      {/* Same frame as page.tsx and AnalysisResult, so nothing jumps when the report arrives. */}
      <div
        className={`${PAGE_BLEED} mb-8 flex items-center justify-between gap-4 border-b border-line py-3`}
        aria-hidden="true"
      >
        <Bone className="h-5 w-[60%] rounded-md" />
        <Bone className="h-5 w-24 rounded-md" />
      </div>
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
        <div className="@container" aria-hidden="true">
          <div className="skeleton-on-dark grid min-h-59 rounded-3xl bg-ink-deep @3xl:grid-cols-[260px_minmax(0,1fr)]">
            <div className="flex flex-col justify-between gap-5 border-b border-white/10 px-8 py-7 @3xl:border-r @3xl:border-b-0">
              <Bone className="h-3 w-21 rounded-md" />
              <Bone className="h-20 w-33 rounded-xl" />
              <Bone className="h-1 w-full rounded-md" />
            </div>
            <div className="flex flex-col gap-3 px-9 py-7">
              <Bone className="h-3 w-24 rounded-md" />
              <Bone className="h-7.5 w-[48%] rounded-md" />
              <Bone className="h-3 w-[86%] rounded-md" />
              <Bone className="h-3 w-[64%] rounded-md" />
              <div className="mt-2.5 grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-9">
                {[0, 1].map(key => (
                  <div key={key} className="flex flex-col gap-2">
                    <Bone className="h-3 w-[70%] rounded-md" />
                    <Bone className="h-4 w-[45%] rounded-md" />
                    <Bone className="h-0.75 w-full rounded-md" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-8" aria-hidden="true">
          <div className="flex flex-col gap-3 rounded-xl border border-line bg-card p-6 shadow-sm">
            <Bone className="h-4.5 w-45 rounded-md" />
            <Bone className="h-3 w-35 rounded-md" />
            <Bone className="mt-1.5 h-65 w-full rounded-lg" />
          </div>
          <div className="flex flex-col gap-3 rounded-xl border border-line bg-card p-6 shadow-sm">
            <Bone className="h-4.5 w-50 rounded-md" />
            {['w-[96%]', 'w-[92%]', 'w-[98%]', 'w-[70%]'].map(width => (
              <Bone key={width} className={`h-3 rounded-md ${width}`} />
            ))}
          </div>
          <div className="flex flex-col gap-3 rounded-xl border border-line bg-card p-6 shadow-sm">
            <Bone className="h-4.5 w-55 rounded-md" />
            {[0, 1, 2].map(key => (
              <div
                key={key}
                className="flex items-center gap-3 border-t border-line py-2.5"
              >
                <Bone className="size-5.5 rounded-full" />
                <Bone className="h-3 flex-1 rounded-md" />
                <Bone className="h-5.5 w-21 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
