'use client';

import {
  type ComponentType,
  type ReactNode,
  type SVGProps,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import { type Locale, useLocale, useTranslations } from 'next-intl';
import Button from '@/components/Button';
import Bell from '@/assets/Bell';
import Check from '@/assets/Check';
import Chevron from '@/assets/Chevron';
import ClockIcon from '@/assets/Clock';
import DocumentIcon from '@/assets/Document';
import GlobeIcon from '@/assets/Globe';
import Heart from '@/assets/Heart';
import LanguageIcon from '@/assets/Language';
import Magnifier from '@/assets/Magnifier';
import Newspaper from '@/assets/Newspaper';
import RefreshIcon from '@/assets/Refresh';
import Scan from '@/assets/Scan';
import ShieldIcon from '@/assets/Shield';
import WarningIcon from '@/assets/Warning';
import { displayHostname } from '@/components/analysis-result/format';
import type {
  AnalysisStage,
  ReportView,
} from '@/components/analysis-result/types';

interface PendingAnalysisProps {
  createdAt: string;
  stage?: AnalysisStage | null;
  sourceType?: ReportView['source_type'];
  inputText?: string | null;
  inputUrl?: string | null;
  fileFilename?: string | null;
  connectionError?: string | null;
  onRetry?: () => void;
  actions?: ReactNode;
}

// The worker reports the real stage, each shown as one step.
const STEPS: { stage: AnalysisStage; Icon: typeof Scan }[] = [
  { stage: 'preparing', Icon: Scan },
  { stage: 'extractor', Icon: Magnifier },
  { stage: 'translator', Icon: LanguageIcon },
  { stage: 'investigator', Icon: Newspaper },
  { stage: 'health_expert', Icon: Heart },
];

// Past this many seconds, warn that it is slower than usual and offer a way out.
const SLOW_AFTER_SECONDS = 240;

function formatElapsed(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

// Local time only exists in the browser, so it is not rendered during SSR to avoid a hydration mismatch.
const subscribeNever = () => () => {};

function formatSentAt(createdAt: string, locale: Locale): string | null {
  const date = new Date(createdAt);
  return Number.isNaN(date.getTime())
    ? null
    : date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
}

type NotifyPermission = NotificationPermission | 'unsupported';

// Notification.permission has no native event, so a minimal store reads it safely during SSR and refreshes the UI once the permission prompt resolves, whatever the answer.
const notifyListeners = new Set<() => void>();

function subscribeNotifyPermission(callback: () => void): () => void {
  notifyListeners.add(callback);
  return () => notifyListeners.delete(callback);
}

function getNotifyPermission(): NotifyPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

function requestNotifyPermission(): Promise<void> {
  if (!('Notification' in window)) return Promise.resolve();
  return Notification.requestPermission().then(() => {
    for (const listener of notifyListeners) listener();
  });
}

const NOTICE_TONE = {
  danger: 'border-danger/30 bg-danger-soft text-danger-ink',
  warning: 'border-warning/30 bg-warning-soft text-warning-ink',
} as const;

// Notice inside the reply, a connection error or a slower than usual Analysis.
function Notice({
  tone,
  Icon,
  title,
  children,
  actions,
  role,
}: {
  tone: keyof typeof NOTICE_TONE;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  children: ReactNode;
  actions?: ReactNode;
  role?: 'alert';
}) {
  return (
    <div
      role={role}
      className={`flex items-start gap-3.5 rounded-xl border px-4 py-3.5 ${NOTICE_TONE[tone]}`}
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-card">
        <Icon className="size-4.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">{title}</p>
        <div className="mt-0.5 text-sm leading-relaxed">{children}</div>
        {actions ? (
          <div className="mt-3 flex flex-wrap gap-2">{actions}</div>
        ) : null}
      </div>
    </div>
  );
}

// The submitted content is shown as the user's message in the conversation.
function SubmittedContent({
  sourceType,
  inputText,
  inputUrl,
  fileFilename,
}: Pick<
  PendingAnalysisProps,
  'sourceType' | 'inputText' | 'inputUrl' | 'fileFilename'
>) {
  const t = useTranslations('pending');
  const bubble =
    'self-end border border-line bg-card rounded-tl-3xl rounded-tr-3xl rounded-br-md rounded-bl-3xl';

  if (sourceType === 'url' && inputUrl) {
    return (
      <a
        href={inputUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`${bubble} flex w-105 max-w-full items-center gap-3.5 px-4 py-3.5 transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
          <GlobeIcon className="size-4.5" />
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <b className="text-sm font-bold text-ink">
            {displayHostname(inputUrl)}
          </b>
          <span className="truncate text-xs text-primary">{inputUrl}</span>
        </span>
      </a>
    );
  }

  if (sourceType === 'file' && fileFilename) {
    const extension = fileFilename.split('.').pop()?.toUpperCase() ?? '';
    return (
      <div
        className={`${bubble} flex w-105 max-w-full items-center gap-3.5 px-4 py-3.5`}
      >
        <span className="grid h-12 w-10 shrink-0 place-items-center rounded-lg bg-danger-soft text-xs font-extrabold tracking-wide text-danger-ink">
          {extension}
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <b className="truncate text-sm font-bold text-ink">{fileFilename}</b>
          <span className="text-xs font-semibold text-muted">
            {t('uploadedFile')}
          </span>
        </span>
      </div>
    );
  }

  if (!inputText) return null;
  return (
    <div
      className={`${bubble} max-h-60 max-w-140 overflow-y-auto px-4.5 py-3.5 text-base leading-relaxed whitespace-pre-wrap text-body`}
    >
      {inputText}
    </div>
  );
}

export default function PendingAnalysis({
  createdAt,
  stage,
  sourceType = 'text',
  inputText,
  inputUrl,
  fileFilename,
  connectionError,
  onRetry,
  actions,
}: PendingAnalysisProps) {
  const t = useTranslations('pending');
  const tFailed = useTranslations('report.failed');
  const tAnalysis = useTranslations('analysis');
  const locale = useLocale();
  const [elapsed, setElapsed] = useState(0);
  const [trailOpen, setTrailOpen] = useState(true);

  useEffect(() => {
    const parsed = new Date(createdAt).getTime();
    const startMs = Number.isNaN(parsed) ? Date.now() : parsed;
    const tick = () =>
      setElapsed(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [createdAt]);

  const notifyPermission = useSyncExternalStore(
    subscribeNotifyPermission,
    getNotifyPermission,
    () => 'unsupported' as NotifyPermission
  );
  const sentAt = useSyncExternalStore(
    subscribeNever,
    () => formatSentAt(createdAt, locale),
    () => null
  );

  // No stage yet (just enqueued), so the first step shows as active.
  const activeStep = Math.max(
    0,
    STEPS.findIndex(step => step.stage === stage)
  );

  // Only time the steps whose start this tab has seen.
  const [seenStep, setSeenStep] = useState(activeStep);
  const [stepStarts, setStepStarts] = useState<Record<number, number>>({});
  if (activeStep !== seenStep) {
    setSeenStep(activeStep);
    setStepStarts(starts => ({ ...starts, [activeStep]: elapsed }));
  }
  const stepDuration = (index: number): string | null => {
    const start = stepStarts[index];
    const end = stepStarts[index + 1];
    return start != null && end != null ? formatElapsed(end - start) : null;
  };

  // Links and files replace the first step's description with their own.
  const descriptionOf = (index: number) => {
    if (index === 0 && sourceType === 'url') return t('prepUrl');
    if (index === 0 && sourceType === 'file') return t('prepFile');
    return t(`step.${STEPS[index].stage}.doing`);
  };
  const lastStep = STEPS.length - 1;
  const stepsLeft = lastStep - activeStep;

  const isSlow = elapsed >= SLOW_AFTER_SECONDS;
  const status = `${isSlow ? t('slow') : descriptionOf(activeStep)}…`;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col">
      <h1 className="sr-only">{tAnalysis('tabPending')}</h1>
      <div className="flex flex-1 flex-col gap-7">
        <p className="flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap text-muted">
          <DocumentIcon className="size-4" />
          {t(`source.${sourceType}`)}
          {sentAt && ` · ${t('sentAt', { time: sentAt })}`}
        </p>

        <SubmittedContent
          sourceType={sourceType}
          inputText={inputText}
          inputUrl={inputUrl}
          fileFilename={fileFilename}
        />

        <div className="flex items-start gap-3.5">
          <div
            aria-hidden="true"
            className="animate-pulse-ring relative isolate grid size-8.5 shrink-0 place-items-center rounded-xl bg-primary-fill text-white"
          >
            <ShieldIcon className="size-4.5" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-3 pt-0.5">
            <p className="-mb-2 text-sm leading-7.5 font-bold text-ink">
              VeriTrust
            </p>

            {connectionError ? (
              <Notice
                role="alert"
                tone="danger"
                Icon={WarningIcon}
                title={t('interrupted')}
                actions={
                  onRetry ? (
                    <Button variant="soft" onClick={onRetry}>
                      <RefreshIcon />
                      {t('retryNow')}
                    </Button>
                  ) : null
                }
              >
                {connectionError}
              </Notice>
            ) : null}

            <div className="flex max-w-full items-center gap-2.5 py-1">
              <p
                role="status"
                className="animate-thinking text-base font-semibold"
              >
                {status}
              </p>
              <span className="text-sm font-semibold text-muted tabular-nums">
                {formatElapsed(elapsed)}
              </span>
              <button
                type="button"
                aria-label={t('steps')}
                aria-expanded={trailOpen}
                aria-controls="pending-trail"
                onClick={() => setTrailOpen(open => !open)}
                className="grid size-6 cursor-pointer place-items-center rounded-md text-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Chevron
                  aria-hidden
                  className={`size-3.5 transition-transform ${trailOpen ? 'rotate-180' : ''}`}
                />
              </button>
            </div>

            <ol
              id="pending-trail"
              hidden={!trailOpen}
              className="flex flex-col border-l-2 border-line py-0.5 pl-4"
            >
              {STEPS.map((step, index) => {
                if (index > activeStep) return null;
                const isDone = index < activeStep;
                const StepIcon = isDone ? Check : step.Icon;
                return (
                  <li
                    key={step.stage}
                    aria-current={isDone ? undefined : 'step'}
                    className="grid grid-cols-[22px_minmax(0,1fr)_auto] items-start gap-2.5 py-1.75"
                  >
                    <span
                      className={`grid size-5.5 place-items-center rounded-full ${
                        isDone
                          ? 'bg-success-soft text-success-ink'
                          : 'bg-primary-soft text-primary'
                      }`}
                    >
                      <StepIcon className="size-3.25" />
                    </span>
                    <span className="flex flex-col gap-px text-sm leading-snug text-muted">
                      <b
                        className={`text-sm font-bold ${isDone ? 'text-body' : 'text-ink'}`}
                      >
                        {t(`step.${step.stage}.name`)}
                      </b>
                      {isDone
                        ? t(`step.${step.stage}.done`)
                        : `${descriptionOf(index)}.`}
                    </span>
                    <span
                      className={`pt-0.5 text-xs font-semibold tabular-nums ${isDone ? 'text-muted' : 'text-primary'}`}
                    >
                      {isDone ? stepDuration(index) : t('now')}
                    </span>
                  </li>
                );
              })}
              {stepsLeft > 0 && (
                <li className="grid grid-cols-[22px_minmax(0,1fr)] items-start gap-2.5 py-1.75">
                  <span className="size-5.5 rounded-full border-[1.5px] border-dashed border-line-strong" />
                  <span className="text-sm leading-snug text-muted">
                    {t('stepsLeft', { count: stepsLeft })}
                  </span>
                </li>
              )}
            </ol>

            {isSlow && (
              <Notice
                tone="warning"
                Icon={ClockIcon}
                title={t('slow')}
                actions={
                  <>
                    <Button href="/app/historial" variant="soft">
                      {t('goToHistory')}
                    </Button>
                    <Button href="/app/analisis" variant="soft">
                      {tFailed('analyzeOther')}
                    </Button>
                  </>
                }
              >
                {t('slowText')}
              </Notice>
            )}

            <div className="flex gap-1.25 pt-1.5" aria-hidden="true">
              {['', '[animation-delay:.15s]', '[animation-delay:.3s]'].map(
                delay => (
                  <i
                    key={delay}
                    className={`animate-typing-dot size-1.75 rounded-full bg-primary ${delay}`}
                  />
                )
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="sticky bottom-6 mt-8 flex flex-wrap items-center gap-3 rounded-3xl border border-line-strong bg-card py-3.5 pr-3.5 pl-5 shadow-[0_1px_2px_rgba(18,33,31,.05),0_10px_30px_rgba(18,33,31,.08)]">
        <div className="min-w-0 flex-[1_1_300px]">
          <p className="text-sm font-semibold text-ink">{t('willAppear')}</p>
          <p className="mt-0.5 text-xs leading-snug text-muted">
            {t('canClose')}
          </p>
        </div>
        {notifyPermission === 'granted' ? (
          <span className="inline-flex items-center gap-1.75 px-1 py-2.25 text-sm font-semibold whitespace-nowrap text-success-ink">
            <Check className="size-3.75" />
            {t('willNotify')}
          </span>
        ) : notifyPermission === 'default' ? (
          <Button variant="soft" onClick={() => void requestNotifyPermission()}>
            <Bell />
            {t('notifyMe')}
          </Button>
        ) : null}
        {actions}
      </div>
    </div>
  );
}
