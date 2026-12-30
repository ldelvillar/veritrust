'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import CheckIcon from '@/assets/Check';
import ShieldIcon from '@/assets/Shield';
import Spinner from '@/assets/Spinner';
import WarningIcon from '@/assets/Warning';
import LocaleLink from '@/components/LocaleLink';
import PublicButton from '@/components/PublicButton';
import { CONTACT_LIMITS } from '@/config/contact';
import { useContactSubmission } from '@/hooks/useContactSubmission';

type Values = {
  nombre: string;
  email: string;
  asunto: Reason | '';
  mensaje: string;
  consent: boolean;
};

type FieldErrors = Partial<Record<keyof Values, boolean>>;

// The team reads the reason in Spanish, whatever language the form is in.
const REASONS = {
  general: 'Consulta general',
  support: 'Soporte técnico',
  sales: 'Ventas / planes',
  press: 'Prensa',
  partnership: 'Alianza / colaboración',
} as const;

type Reason = keyof typeof REASONS;

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const inputBase =
  'w-full rounded-xs border px-3.5 py-3.25 text-sm text-body transition placeholder:text-faint focus:border-primary focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-primary-soft';

function fieldClass(invalid: boolean) {
  return `${inputBase} ${
    invalid
      ? 'border-danger bg-danger-soft'
      : 'border-line-strong bg-surface-subtle'
  }`;
}

const labelClass = 'flex items-center gap-1.5 text-sm font-bold text-body';
const errClass = 'text-xs font-semibold text-danger-ink';
const reqMark = <span className="text-primary">*</span>;

export default function ContactForm() {
  const t = useTranslations();
  const [values, setValues] = useState<Values>({
    nombre: '',
    email: '',
    asunto: '',
    mensaje: '',
    consent: false,
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [sent, setSent] = useState(false);
  const [firstName, setFirstName] = useState('');
  const { submit, isLoading, error } = useContactSubmission();

  const update = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues(prev => ({ ...prev, [key]: value }));
    setErrors(prev => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const messageTooLong = values.mensaje.trim().length > CONTACT_LIMITS.message;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const next: FieldErrors = {};
    if (!values.nombre.trim()) next.nombre = true;
    if (!EMAIL_RE.test(values.email)) next.email = true;
    if (!values.asunto) next.asunto = true;
    if (!values.mensaje.trim() || messageTooLong) next.mensaje = true;
    if (!values.consent) next.consent = true;

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const ok = await submit({
      type: 'contact',
      name: values.nombre.trim(),
      email: values.email.trim(),
      subject: REASONS[values.asunto as Reason],
      message: values.mensaje.trim(),
    });
    if (!ok) return;

    setFirstName(values.nombre.trim().split(' ')[0]);
    setSent(true);
  };

  return (
    <div
      id="formulario"
      className="rounded-xs border border-line-strong bg-white px-8 py-8.5 shadow-[0_1px_2px_rgba(18,33,31,0.05),0_10px_30px_rgba(18,33,31,0.06)]"
    >
      {sent ? (
        <div className="flex flex-col items-center px-5 py-7.5 text-center">
          <div className="mb-5.5 grid size-18.5 place-items-center rounded-xs bg-success-soft text-success-ink">
            <CheckIcon className="size-9.5" strokeWidth={2.2} />
          </div>
          <h2 className="mb-3 font-display text-display-sm font-normal tracking-[-0.005em] text-ink">
            {t('contactForm.sentTitle')}
          </h2>
          <p className="mb-6.5 max-w-107.5 text-base leading-relaxed text-muted">
            {t('contactForm.sentText', { name: firstName })}
          </p>
          <PublicButton href="/" size="lg">
            {t('common.backHome')}
          </PublicButton>
        </div>
      ) : (
        <>
          <h2 className="font-display text-2xl leading-[1.1] font-normal tracking-[-0.005em] text-ink">
            {t.rich('contactForm.title', {
              em: chunks => <em className="italic">{chunks}</em>,
            })}
          </h2>
          <p className="mt-1.5 mb-6 text-sm leading-snug text-muted">
            {t('contactForm.intro')}
          </p>

          <form noValidate onSubmit={handleSubmit}>
            <div className="grid gap-x-5 gap-y-4.5 md:grid-cols-2">
              <div className="flex flex-col gap-2">
                <label htmlFor="nombre" className={labelClass}>
                  {t('contactForm.name')} {reqMark}
                </label>
                <input
                  id="nombre"
                  name="nombre"
                  type="text"
                  placeholder={t('contactForm.namePlaceholder')}
                  value={values.nombre}
                  maxLength={CONTACT_LIMITS.name}
                  onChange={e => update('nombre', e.target.value)}
                  className={fieldClass(!!errors.nombre)}
                />
                {errors.nombre && (
                  <span className={errClass}>{t('contactForm.nameError')}</span>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="email" className={labelClass}>
                  {t('contactForm.email')} {reqMark}
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  placeholder={t('contactForm.emailPlaceholder')}
                  value={values.email}
                  maxLength={CONTACT_LIMITS.email}
                  onChange={e => update('email', e.target.value)}
                  className={fieldClass(!!errors.email)}
                />
                {errors.email && (
                  <span className={errClass}>
                    {t('contactForm.emailError')}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-2 md:col-span-2">
                <label htmlFor="asunto" className={labelClass}>
                  {t('contactForm.reason')} {reqMark}
                </label>
                <div className="relative">
                  <select
                    id="asunto"
                    name="asunto"
                    value={values.asunto}
                    onChange={e =>
                      update('asunto', e.target.value as Values['asunto'])
                    }
                    className={`${fieldClass(!!errors.asunto)} cursor-pointer appearance-none pr-10`}
                  >
                    <option value="">
                      {t('contactForm.reasonPlaceholder')}
                    </option>
                    {(Object.keys(REASONS) as Reason[]).map(reason => (
                      <option key={reason} value={reason}>
                        {t(`contactForm.reasons.${reason}`)}
                      </option>
                    ))}
                  </select>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-faint"
                  >
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </div>
                {errors.asunto && (
                  <span className={errClass}>
                    {t('contactForm.reasonError')}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-2 md:col-span-2">
                <label htmlFor="mensaje" className={labelClass}>
                  {t('contactForm.message')} {reqMark}
                </label>
                <textarea
                  id="mensaje"
                  name="mensaje"
                  placeholder={t('contactForm.messagePlaceholder')}
                  value={values.mensaje}
                  onChange={e => update('mensaje', e.target.value)}
                  className={`${fieldClass(!!errors.mensaje)} min-h-29.5 resize-y leading-relaxed`}
                />
                {errors.mensaje && (
                  <span className={errClass}>
                    {messageTooLong
                      ? t('contactForm.messageTooLong', {
                          max: CONTACT_LIMITS.message,
                        })
                      : t('contactForm.messageError')}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-2 md:col-span-2">
                <div className="mt-1 flex items-start gap-2.75">
                  <input
                    id="consent"
                    name="consent"
                    type="checkbox"
                    checked={values.consent}
                    onChange={e => update('consent', e.target.checked)}
                    className="mt-0.5 size-4.5 shrink-0 cursor-pointer accent-primary"
                  />
                  <label
                    htmlFor="consent"
                    className="text-xs leading-snug font-medium text-muted"
                  >
                    {t.rich('contactForm.consent', {
                      link: chunks => (
                        <LocaleLink
                          href="/politica-de-privacidad"
                          className="font-bold text-accent underline underline-offset-2"
                        >
                          {chunks}
                        </LocaleLink>
                      ),
                    })}
                  </label>
                </div>
                {errors.consent && (
                  <span className={`mt-2 block ${errClass}`}>
                    {t('contactForm.consentError')}
                  </span>
                )}
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-6 flex w-full items-center gap-2 rounded-xl border border-danger/20 bg-danger-soft p-4 text-sm text-danger-ink"
              >
                <WarningIcon className="size-5 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <PublicButton type="submit" size="lg" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Spinner className="size-5 animate-spin" />
                    {t('contactForm.sending')}
                  </>
                ) : (
                  t('contactForm.submit')
                )}
              </PublicButton>
              <span className="flex items-center gap-1.75 text-xs text-muted">
                <ShieldIcon
                  className="size-3.75 text-faint"
                  strokeWidth={2.1}
                />
                {t('contactForm.safe')}
              </span>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
