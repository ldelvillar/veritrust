import { useTranslations } from 'next-intl';
import Link from 'next/link';
import WarningIcon from '@/assets/Warning';

export default function Disclaimer({
  showHelp = false,
}: {
  showHelp?: boolean;
}) {
  const t = useTranslations('report');
  return (
    <p className="flex items-start gap-2.5 rounded-xl bg-warning-soft px-4 py-3 text-xs leading-relaxed text-warning-ink print:break-inside-avoid">
      <WarningIcon className="mt-px size-4 shrink-0" aria-hidden />
      <span>
        {t.rich('disclaimer', {
          b: chunks => <b className="font-bold">{chunks}</b>,
        })}
        {showHelp && (
          <>
            {' '}
            <Link
              href="/app/ayuda"
              className="rounded-xs font-bold whitespace-nowrap underline underline-offset-2 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current print:hidden"
            >
              {t('howToRead')} →
            </Link>
          </>
        )}
      </span>
    </p>
  );
}
