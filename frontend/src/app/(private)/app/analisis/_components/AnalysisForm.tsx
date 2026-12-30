'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';

import ArrowIcon from '@/assets/Arrow';
import DocumentIcon from '@/assets/Document';
import GlobeIcon from '@/assets/Globe';
import Spinner from '@/assets/Spinner';
import TypeIcon from '@/assets/Type';
import UploadIcon from '@/assets/Upload';
import WarningIcon from '@/assets/Warning';
import LockIcon from '@/assets/Lock';
import PdfViewer from '@/components/PdfViewer';
import UpgradePrompt from '@/components/UpgradePrompt';
import { useAnalysisSubmission } from '@/hooks/useAnalysisSubmission';
import { usePlan } from '@/hooks/usePlan';
import { usePlanFormat } from '@/hooks/usePlanFormat';
import type { components, paths } from '@/types/api';

import PreviousAnalysisNotice from './PreviousAnalysisNotice';

type ClientConfig =
  paths['/config']['get']['responses']['200']['content']['application/json'];

const isPdfFile = (file: File): boolean =>
  file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

const isLikelyUrl = (value: string): boolean => {
  const trimmed = value.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  try {
    const { hostname } = new URL(
      trimmed.startsWith('http') ? trimmed : `https://${trimmed}`
    );
    return /\.[a-z]{2,}$/i.test(hostname);
  } catch {
    return false;
  }
};

// '.pdf' becomes 'PDF' for the accepted-type labels.
const suffixLabel = (suffix: string): string =>
  suffix.replace('.', '').toUpperCase();

const megabytes = (bytes: number): string =>
  `${Math.round(bytes / (1024 * 1024))} MB`;

export default function AnalysisForm({
  limits,
}: {
  limits: ClientConfig | null;
}) {
  const t = useTranslations('analysis');
  const { formatCount, formatDate } = usePlanFormat();
  const {
    submit,
    submitAgain,
    submitFile,
    previous,
    clearPrevious,
    isLoading,
    error,
    setError,
  } = useAnalysisSubmission();
  const { plan, limits: planLimits, usage } = usePlan();
  const isFree = plan?.plan === 'free';
  const filesLocked = planLimits?.files === false;
  const isExhausted = usage?.remaining === 0;
  // The Plan sets the text maximum, and /config only provides the schema maximum if the Plan did not load.
  const maxChars = planLimits?.max_input_chars ?? limits?.max_input_text_length;

  const [inputMethod, setInputMethod] =
    useState<components['schemas']['SourceType']>('text');
  const [formData, setFormData] = useState({ text: '', url: '' });
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(150, Math.max(90, el.scrollHeight))}px`;
  }, [formData.text, inputMethod]);

  const handleDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const applyFile = (file: File) => {
    if (limits && file.size > limits.max_file_bytes) {
      setError(t('fileTooLarge', { size: megabytes(limits.max_file_bytes) }));
      return;
    }
    setError(null);
    setSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      applyFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      applyFile(e.target.files[0]);
    }
  };

  // The notice speaks of the content as it was submitted, so any edit removes it.
  const editContent = (change: Partial<typeof formData>) => {
    clearPrevious();
    setFormData({ ...formData, ...change });
  };

  const selectMethod = (method: typeof inputMethod) => {
    clearPrevious();
    setInputMethod(method);
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>
  ) => {
    editContent({ [e.target.name]: e.target.value });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
    const target = e.target as EventTarget | null;
    const isTextArea = target instanceof HTMLTextAreaElement;
    // Enter on a button or link of the form activates it instead of submitting.
    if (!isTextArea && !(target instanceof HTMLInputElement)) return;
    if (isTextArea && e.shiftKey) return;
    if (inputMethod === 'file') return;
    e.preventDefault();
    // requestSubmit ignores the disabled button, so Enter follows the same rule as the button.
    if (!canRun) return;
    e.currentTarget.requestSubmit();
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (inputMethod === 'file') {
      if (!selectedFile) {
        setError(t('needFile'));
        return;
      }
      // Every file (PDF/TXT/MD) is uploaded as is, and the backend extracts the text and stores the binary.
      await submitFile(selectedFile);
      return;
    }

    if (inputMethod === 'url') {
      if (!formData.url.trim()) {
        setError(t('needUrl'));
        return;
      }
      if (!isLikelyUrl(formData.url)) {
        setError(t('badUrl'));
        return;
      }
      const fullUrl = formData.url.startsWith('http')
        ? formData.url
        : `https://${formData.url}`;
      await submit({ url: fullUrl, source_type: 'url' });
      return;
    }

    if (!formData.text.trim()) {
      setError(t('needText'));
      return;
    }
    await submit({ text: formData.text, source_type: 'text' });
  };

  const trimmedTextLength = formData.text.trim().length;
  const trimmedUrl = formData.url.trim();
  const isUrlValid = isLikelyUrl(trimmedUrl);
  const showUrlHint = trimmedUrl.length > 0 && !isUrlValid;

  const isTextTooLong = maxChars !== undefined && trimmedTextLength > maxChars;

  // Without known limits only non-empty text is required, and the API has the last word.
  const isTextLengthValid =
    trimmedTextLength > 0 &&
    (!limits || trimmedTextLength >= limits.min_input_text_length) &&
    !isTextTooLong;

  const canRun =
    !isExhausted &&
    ((inputMethod === 'text' && isTextLengthValid) ||
      (inputMethod === 'url' && isUrlValid) ||
      (inputMethod === 'file' && !!selectedFile && !filesLocked));

  const tabs = [
    { id: 'text' as const, label: t('type.text'), Icon: TypeIcon },
    { id: 'url' as const, label: t('type.url'), Icon: GlobeIcon },
    { id: 'file' as const, label: t('type.file'), Icon: DocumentIcon },
  ];

  // Stable ids to associate each tab with its panel (tablist semantics).
  const baseId = useId();
  const tabId = (id: string) => `${baseId}-tab-${id}`;
  const panelId = `${baseId}-panel`;
  const urlHintId = `${baseId}-url-hint`;

  // Arrow-key navigation of the WAI-ARIA tablist pattern (automatic activation).
  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const delta = e.key === 'ArrowRight' ? 1 : -1;
    const index = tabs.findIndex(tab => tab.id === inputMethod);
    const next = tabs[(index + delta + tabs.length) % tabs.length].id;
    selectMethod(next);
    document.getElementById(tabId(next))?.focus();
  };

  const controls = (
    <>
      <div
        role="tablist"
        aria-label={t('inputMethod')}
        className="absolute bottom-3.5 left-3.5 inline-flex gap-0.75 rounded-xl border border-line bg-card p-1 shadow-[0_2px_8px_rgba(12,79,82,.12)]"
      >
        {tabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={tabId(id)}
            aria-selected={inputMethod === id}
            aria-controls={panelId}
            tabIndex={inputMethod === id ? 0 : -1}
            disabled={isLoading}
            onClick={() => selectMethod(id)}
            onKeyDown={handleTabKeyDown}
            className={`flex items-center gap-1.75 rounded-lg px-3 py-1.75 text-sm font-bold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
              inputMethod === id
                ? 'bg-primary-soft text-primary-strong'
                : 'text-muted hover:text-body'
            }`}
          >
            <Icon className="size-3.75" />
            <span>{label}</span>
            {id === 'file' && filesLocked && (
              <LockIcon
                className="size-3 text-faint"
                aria-label={t('proPlan')}
              />
            )}
          </button>
        ))}
      </div>
      <button
        type="submit"
        disabled={isLoading || !canRun}
        className="absolute right-3.5 bottom-3.5 flex size-10 items-center justify-center rounded-lg bg-primary-fill text-white transition-colors hover:bg-primary-fill-strong disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isLoading ? (
          <Spinner className="size-4.5 animate-spin" />
        ) : (
          <ArrowIcon className="size-4.5 rotate-180" aria-label={t('submit')} />
        )}
      </button>
    </>
  );

  return (
    <>
      <form
        className="relative w-full max-w-190"
        onSubmit={handleSubmit}
        onKeyDown={handleKeyDown}
      >
        {inputMethod === 'text' && (
          <div role="tabpanel" id={panelId} aria-labelledby={tabId('text')}>
            <label htmlFor="analysis-text" className="sr-only">
              {t('textLabel')}
            </label>
            <div className="relative rounded-xl border border-line-strong bg-surface-subtle pb-17 transition-all focus-within:border-primary focus-within:bg-card focus-within:shadow-[0_0_0_4px_var(--color-primary-soft)]">
              <textarea
                id="analysis-text"
                name="text"
                ref={textareaRef}
                disabled={isLoading}
                className="max-h-37.5 min-h-22.5 w-full resize-none overflow-auto border-0 bg-transparent p-4 font-[inherit] text-base leading-relaxed font-medium text-body placeholder:text-faint focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                placeholder={t('textPlaceholder')}
                value={formData.text}
                onChange={handleChange}
              />
              {isTextTooLong && maxChars !== undefined && (
                <p className="px-4 pb-2 text-xs font-semibold text-danger-ink">
                  {t(isFree ? 'textTooLongFree' : 'textTooLong', {
                    max: formatCount(maxChars),
                  })}
                </p>
              )}
              {controls}
            </div>
          </div>
        )}

        {inputMethod === 'url' && (
          <div role="tabpanel" id={panelId} aria-labelledby={tabId('url')}>
            <label htmlFor="analysis-url" className="sr-only">
              {t('urlLabel')}
            </label>
            <div className="relative rounded-xl border border-line-strong bg-surface-subtle pb-17 transition-all focus-within:border-primary focus-within:bg-card focus-within:shadow-[0_0_0_4px_var(--color-primary-soft)]">
              <div className="flex items-center py-5">
                <span className="pr-1 pl-4 text-sm font-bold text-muted">
                  https://
                </span>
                <input
                  id="analysis-url"
                  name="url"
                  type="text"
                  disabled={isLoading}
                  className="flex-1 border-none bg-transparent py-1.5 pr-4 pl-1 font-[inherit] text-base text-body placeholder:text-faint focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                  placeholder={t('urlPlaceholder')}
                  value={formData.url}
                  onChange={handleChange}
                  aria-invalid={showUrlHint}
                  aria-describedby={showUrlHint ? urlHintId : undefined}
                />
              </div>
              {showUrlHint && (
                <p
                  id={urlHintId}
                  className="px-4 pb-2 text-xs font-semibold text-faint"
                >
                  {t('urlHint')}
                </p>
              )}
              {isFree && planLimits && (
                <p className="px-4 pb-2 text-xs font-semibold text-faint">
                  {t('urlFree', {
                    max: formatCount(planLimits.max_input_chars),
                  })}
                </p>
              )}
              {controls}
            </div>
          </div>
        )}

        {inputMethod === 'file' && (
          <div role="tabpanel" id={panelId} aria-labelledby={tabId('file')}>
            <div className="relative pb-17">
              {filesLocked ? (
                <UpgradePrompt
                  title={t('filesLockedTitle')}
                  className="min-h-45 justify-center"
                >
                  {t('filesLockedText')}
                </UpgradePrompt>
              ) : (
                <label
                  htmlFor="file-upload"
                  className={`flex min-h-45 w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed py-6 text-center transition-all ${
                    isDragging
                      ? 'border-primary bg-surface'
                      : 'border-line-strong bg-surface-subtle hover:border-primary hover:bg-surface'
                  } ${isLoading ? 'pointer-events-none opacity-60' : ''}`}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  <div className="mb-3 grid size-13 place-items-center rounded-2xl bg-primary-soft text-primary">
                    <UploadIcon className="size-5.5" />
                  </div>
                  {selectedFile ? (
                    <p className="text-base font-semibold text-ink">
                      {t.rich('fileReady', {
                        file: selectedFile.name,
                        name: chunks => (
                          <span className="text-primary">{chunks}</span>
                        ),
                      })}
                    </p>
                  ) : (
                    <p className="text-base font-semibold text-ink">
                      {t.rich('dropFile', {
                        b: chunks => (
                          <span className="text-primary">{chunks}</span>
                        ),
                      })}
                    </p>
                  )}
                  <p className="mt-1.5 text-sm text-muted">{t('fileTypes')}</p>
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                    {(limits?.allowed_file_suffixes ?? [])
                      .map(suffixLabel)
                      .map(t => (
                        <span
                          key={t}
                          className="rounded-lg border border-line bg-card px-2.5 py-1 text-xs font-bold tracking-wide text-muted"
                        >
                          {t}
                        </span>
                      ))}
                    {limits && (
                      <span className="text-xs font-bold text-faint">
                        {t('fileMax', {
                          size: megabytes(limits.max_file_bytes),
                        })}
                      </span>
                    )}
                  </div>
                  <input
                    id="file-upload"
                    type="file"
                    className="hidden"
                    accept={limits?.allowed_file_suffixes.join(',')}
                    disabled={isLoading}
                    onChange={handleFileChange}
                  />
                </label>
              )}
              {controls}
            </div>

            {selectedFile && isPdfFile(selectedFile) && (
              <div className="mt-4">
                <div className="mb-2 flex items-center gap-2 text-sm font-bold text-body">
                  <DocumentIcon className="size-3.75 text-muted" />
                  {t('pdfPreview')}
                </div>
                <PdfViewer file={selectedFile} />
              </div>
            )}
          </div>
        )}

        {isExhausted && usage && (
          <div className="mt-4">
            {isFree ? (
              <UpgradePrompt title={t('exhaustedTitle')}>
                {t('exhaustedFree', { date: formatDate(usage.resets_at) })}
              </UpgradePrompt>
            ) : (
              <p
                role="status"
                className="flex items-center gap-2 rounded-xl border border-warning/30 bg-warning-soft p-4 text-sm font-semibold text-warning-ink"
              >
                <WarningIcon className="size-5 shrink-0" />
                {t('exhausted', { date: formatDate(usage.resets_at) })}
              </p>
            )}
          </div>
        )}

        {previous && (
          <PreviousAnalysisNotice
            previous={previous}
            isLoading={isLoading}
            onAnalyzeAgain={() => void submitAgain()}
          />
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 flex w-full items-center gap-2 rounded-xl border border-danger/20 bg-danger-soft p-4 text-sm text-danger-ink"
          >
            <WarningIcon className="size-5 shrink-0" />
            <p>{error}</p>
          </div>
        )}
      </form>

      {inputMethod === 'text' && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <span className="text-xs font-bold text-faint">{t('try')}</span>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => editContent({ text: t('example1') })}
            className="rounded-full border border-line bg-card px-3 py-1.5 text-xs font-semibold text-body transition-all hover:border-primary hover:bg-surface hover:text-primary-strong disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t('example1Name')}
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => editContent({ text: t('example2') })}
            className="rounded-full border border-line bg-card px-3 py-1.5 text-xs font-semibold text-body transition-all hover:border-primary hover:bg-surface hover:text-primary-strong disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t('example2Name')}
          </button>
        </div>
      )}
    </>
  );
}
