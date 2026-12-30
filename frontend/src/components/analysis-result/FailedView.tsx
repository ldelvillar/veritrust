import { useTranslations } from 'next-intl';
import Magnifier from '@/assets/Magnifier';
import Spinner from '@/assets/Spinner';
import WarningIcon from '@/assets/Warning';
import Button from '@/components/Button';
import type { ErrorCode } from './types';

const REASONS = [
  'URL_EXTRACTION',
  'CONNECTION',
  'SERVICE_UNAVAILABLE',
  'INTERNAL',
  'ANALYSIS_SAVE_FAILED',
  'FILE_EXTRACTION',
] as const satisfies ErrorCode[];

// Input-bound failures, where retrying the same link or file usually fails again.
const INPUT_ERROR_CODES = new Set<ErrorCode>([
  'URL_EXTRACTION',
  'FILE_EXTRACTION',
]);

export default function FailedView({
  errorCode,
  onRetry,
  isRetrying,
  retryError,
}: {
  errorCode: ErrorCode | null | undefined;
  onRetry?: () => void;
  isRetrying?: boolean;
  retryError?: string | null;
}) {
  const t = useTranslations('report.failed');
  // Not a system failure, since the content had no medical claims to check.
  if (errorCode === 'NO_MEDICAL_CLAIMS') {
    return (
      <div className="flex w-full flex-col items-center gap-4 rounded-xl border border-line bg-card p-10 text-center shadow-sm">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
          <Magnifier className="size-7" />
        </div>
        <h1 className="text-xl font-bold text-ink">{t('noClaimsTitle')}</h1>
        <p className="max-w-md text-sm leading-relaxed text-muted">
          {t('noClaimsText')}
        </p>
        <Button href="/app/analisis" className="mt-2">
          {t('analyzeOther')}
        </Button>
      </div>
    );
  }

  const reason = REASONS.find(code => code === errorCode) ?? 'INTERNAL';
  const isInputError = !!errorCode && INPUT_ERROR_CODES.has(errorCode);

  const retryButton = onRetry ? (
    <Button
      onClick={onRetry}
      disabled={isRetrying}
      aria-busy={isRetrying}
      variant={isInputError ? 'soft' : 'primary'}
    >
      {isRetrying && <Spinner className="size-4 animate-spin" />}
      {isRetrying
        ? t('retrying')
        : isInputError
          ? t('retryAnyway')
          : t('retry')}
    </Button>
  ) : null;

  const analyzeOtherButton = (
    <Button
      href="/app/analisis"
      variant={onRetry && !isInputError ? 'soft' : 'primary'}
    >
      {t('analyzeOther')}
    </Button>
  );

  return (
    <div className="flex w-full flex-col items-center gap-4 rounded-xl border border-danger/20 bg-danger-soft p-10 text-center shadow-sm">
      <WarningIcon className="size-10 text-danger" />
      <h1 className="text-xl font-bold text-danger-ink">{t('title')}</h1>
      <p className="max-w-md text-sm leading-relaxed text-danger-ink">
        {t(`reason.${reason}`)}
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        {isInputError ? (
          <>
            {analyzeOtherButton}
            {retryButton}
          </>
        ) : (
          <>
            {retryButton}
            {analyzeOtherButton}
          </>
        )}
      </div>
      {retryError && (
        <p role="alert" className="text-xs font-semibold text-danger-ink">
          {retryError}
        </p>
      )}
    </div>
  );
}
