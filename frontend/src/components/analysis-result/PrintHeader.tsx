import { useFormatter, useTranslations } from 'next-intl';

// Branded header that only appears when printing (PDF), not on screen.
export default function PrintHeader({ createdAt }: { createdAt: string }) {
  const t = useTranslations('report');
  const formattedDate = useFormatter().dateTime(new Date(createdAt), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    // A fixed zone, so the server and the browser render the same day.
    timeZone: 'Europe/Madrid',
  });

  return (
    <div className="hidden items-center justify-between border-b border-line pb-4 print:flex">
      <div className="flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element -- the SVG Logo embeds a pattern image that Chromium prints blank; a raster <img> prints reliably */}
        <img
          src="/images/logo-1316x1316-no-bg.png"
          alt="VeriTrust"
          width={24}
          height={24}
          className="h-6 w-6"
        />
        <span className="text-lg font-bold tracking-tight text-ink">
          VeriTrust
        </span>
      </div>
      <span className="text-xs font-semibold text-muted">
        {t('print.title')} · {formattedDate}
      </span>
    </div>
  );
}
