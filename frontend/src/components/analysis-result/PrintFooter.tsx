import { useTranslations } from 'next-intl';
import { SITE_CONFIG } from '@/config/site';

// Branded footer that only appears when printing (PDF), not on screen.
export default function PrintFooter() {
  const t = useTranslations('report.print');
  return (
    <div className="hidden border-t border-line pt-4 text-xs leading-relaxed text-faint print:block">
      {t.rich('footer', {
        site: () => (
          <a
            href={SITE_CONFIG.domain}
            className="font-semibold text-muted underline-offset-2 hover:underline"
          >
            {SITE_CONFIG.domain}
          </a>
        ),
      })}
    </div>
  );
}
