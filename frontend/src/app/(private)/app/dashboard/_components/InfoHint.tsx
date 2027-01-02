import { useTranslations } from 'next-intl';
import QuestionIcon from '@/assets/Question';
import Tooltip from '@/components/Tooltip';

// The panel spans the nearest positioned ancestor, so it never leaves the screen on a phone.
export default function InfoHint({
  label,
  text,
}: {
  label: string;
  text: string;
}) {
  const t = useTranslations('dashboard');

  return (
    <Tooltip
      ariaLabel={t('howCalculated', { label })}
      trigger={<QuestionIcon className="size-4" />}
      className="inline-flex shrink-0"
      buttonClassName="-m-1 grid size-6 place-items-center rounded-full text-muted transition hover:text-body focus:text-body focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      panelClassName="absolute inset-x-3 top-10 z-10 rounded-lg bg-ink-deep px-3 py-2 text-left text-xs leading-snug font-medium text-white shadow-lg transition-opacity"
    >
      {text}
    </Tooltip>
  );
}
