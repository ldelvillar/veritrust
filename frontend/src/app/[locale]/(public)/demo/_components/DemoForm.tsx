'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import BuildingIcon from '@/assets/Building';
import CheckIcon from '@/assets/Check';
import InstitutionIcon from '@/assets/Institution';
import NewspaperIcon from '@/assets/Newspaper';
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
  org: string;
  cargo: string;
  perfil: string;
  volumen: Volume | '';
  equipo: TeamSize | '';
  mensaje: string;
  consent: boolean;
};

type CheckedKey = 'nombre' | 'email' | 'org' | 'perfil' | 'mensaje' | 'consent';
type FieldErrors = Partial<Record<CheckedKey, boolean>>;

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// The team reads the answers in Spanish, whatever language the form is in.
const VOLUMES = {
  under100: 'Menos de 100 análisis / mes',
  to500: '100 – 500 análisis / mes',
  to2000: '500 – 2.000 análisis / mes',
  over2000: 'Más de 2.000 análisis / mes',
} as const;
const TEAM_SIZES = {
  to5: '1 – 5 personas',
  to20: '6 – 20 personas',
  to100: '21 – 100 personas',
  over100: 'Más de 100 personas',
} as const;
type Volume = keyof typeof VOLUMES;
type TeamSize = keyof typeof TEAM_SIZES;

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

// The Equipo plan's «Acceso anticipado» button arrives with ?plan=equipo.
const PLAN_INTEREST: Record<string, string> = {
  equipo: 'Plan Equipo (acceso anticipado)',
};

const perfiles = [
  {
    value: 'periodismo',
    label: 'Periodismo / verificación',
    key: 'journalism',
    Icon: NewspaperIcon,
  },
  {
    value: 'salud-publica',
    label: 'Salud pública',
    key: 'publicHealth',
    Icon: BuildingIcon,
  },
  {
    value: 'institucion',
    label: 'Institución / otra',
    key: 'institution',
    Icon: InstitutionIcon,
  },
] as const;

function ChevronSelect<T extends string>({
  id,
  value,
  onChange,
  children,
}: {
  id: string;
  value: T;
  onChange: (v: T) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        name={id}
        value={value}
        onChange={e => onChange(e.target.value as T)}
        className={`${fieldClass(false)} cursor-pointer appearance-none pr-10`}
      >
        {children}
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
  );
}

export default function DemoForm() {
  const t = useTranslations();
  const optMark = (
    <span className="text-xs font-semibold text-faint">
      {t('demoForm.optional')}
    </span>
  );
  const [values, setValues] = useState<Values>({
    nombre: '',
    email: '',
    org: '',
    cargo: '',
    perfil: '',
    volumen: '',
    equipo: '',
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
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key as CheckedKey];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const next: FieldErrors = {};
    if (!values.nombre.trim()) next.nombre = true;
    if (!EMAIL_RE.test(values.email)) next.email = true;
    if (!values.org.trim()) next.org = true;
    if (!values.perfil) next.perfil = true;
    if (values.mensaje.trim().length > CONTACT_LIMITS.message)
      next.mensaje = true;
    if (!values.consent) next.consent = true;

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const perfilLabel =
      perfiles.find(p => p.value === values.perfil)?.label ?? values.perfil;
    const metadata: Record<string, string> = {
      Organización: values.org.trim(),
      Perfil: perfilLabel,
    };
    if (values.cargo.trim()) metadata.Cargo = values.cargo.trim();
    if (values.volumen) metadata.Volumen = VOLUMES[values.volumen];
    if (values.equipo) metadata.Equipo = TEAM_SIZES[values.equipo];
    const plan = new URLSearchParams(window.location.search).get('plan');
    if (plan && Object.hasOwn(PLAN_INTEREST, plan))
      metadata.Interés = PLAN_INTEREST[plan];

    const ok = await submit({
      type: 'demo',
      name: values.nombre.trim(),
      email: values.email.trim(),
      subject: values.org.trim(),
      message: values.mensaje.trim() || undefined,
      metadata,
    });
    if (!ok) return;

    setFirstName(values.nombre.trim().split(' ')[0]);
    setSent(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (sent) {
    return (
      <div className="px-6.5 py-8.5 md:px-11.5 md:py-11">
        <div className="flex flex-col items-center px-5 py-7.5 text-center">
          <div className="mb-5.5 grid size-18.5 place-items-center rounded-xs bg-success-soft text-success-ink">
            <CheckIcon className="size-9.5" strokeWidth={2.2} />
          </div>
          <h2 className="mb-3 font-display text-display-sm font-normal tracking-[-0.005em] text-ink">
            {t('demoForm.sentTitle')}
          </h2>
          <p className="mb-6.5 max-w-107.5 text-base leading-relaxed text-muted">
            {t('demoForm.sentText', { name: firstName })}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PublicButton href="/app/analisis" size="lg">
              {t('demoForm.tryMeanwhile')}
            </PublicButton>
            <PublicButton href="/" variant="soft" size="lg">
              {t('common.backHome')}
            </PublicButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-6.5 py-8.5 md:px-11.5 md:py-11">
      <span className="text-xs font-extrabold tracking-[0.12em] text-accent uppercase">
        {t('demoForm.eyebrow')}
      </span>
      <h2 className="mt-2.5 mb-2 font-display text-3xl leading-[1.1] font-normal tracking-[-0.005em] text-ink md:text-display-sm">
        {t.rich('demoForm.title', {
          em: chunks => <em className="italic">{chunks}</em>,
        })}
      </h2>
      <p className="mb-7.5 text-base leading-snug text-muted">
        {t('demoForm.intro')}
      </p>

      <form noValidate onSubmit={handleSubmit}>
        <div className="grid gap-x-5 gap-y-4.5 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label htmlFor="nombre" className={labelClass}>
              {t('contactForm.name')} {reqMark}
            </label>
            <input
              id="nombre"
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
              {t('demoForm.workEmail')} {reqMark}
            </label>
            <input
              id="email"
              type="email"
              placeholder={t('demoForm.workEmailPlaceholder')}
              value={values.email}
              maxLength={CONTACT_LIMITS.email}
              onChange={e => update('email', e.target.value)}
              className={fieldClass(!!errors.email)}
            />
            {errors.email && (
              <span className={errClass}>{t('contactForm.emailError')}</span>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="org" className={labelClass}>
              {t('demoForm.organization')} {reqMark}
            </label>
            <input
              id="org"
              type="text"
              placeholder={t('demoForm.organizationPlaceholder')}
              value={values.org}
              maxLength={CONTACT_LIMITS.subject}
              onChange={e => update('org', e.target.value)}
              className={fieldClass(!!errors.org)}
            />
            {errors.org && (
              <span className={errClass}>
                {t('demoForm.organizationError')}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="cargo" className={labelClass}>
              {t('demoForm.role')} {optMark}
            </label>
            <input
              id="cargo"
              type="text"
              placeholder={t('demoForm.rolePlaceholder')}
              value={values.cargo}
              maxLength={CONTACT_LIMITS.metadata}
              onChange={e => update('cargo', e.target.value)}
              className={fieldClass(false)}
            />
          </div>

          <div className="flex flex-col gap-2 md:col-span-2">
            <label className={labelClass}>
              {t('demoForm.profile')} {reqMark}
            </label>
            <div
              role="radiogroup"
              aria-label={t('demoForm.profileLabel')}
              className="flex flex-wrap gap-2.5"
            >
              {perfiles.map(({ value, key, Icon }) => {
                const active = values.perfil === value;
                return (
                  <label key={value} className="cursor-pointer">
                    <input
                      type="radio"
                      name="perfil"
                      value={value}
                      checked={active}
                      onChange={() => update('perfil', value)}
                      className="sr-only"
                    />
                    <span
                      className={`inline-flex items-center gap-2 rounded-xs border px-3.75 py-2.75 text-sm font-semibold transition ${
                        active
                          ? 'border-primary bg-primary-soft text-accent'
                          : 'border-line-strong bg-surface-subtle text-body hover:border-primary hover:text-accent'
                      }`}
                    >
                      <Icon
                        className={`size-4 ${active ? 'text-primary' : 'text-faint'}`}
                      />
                      {t(`demoForm.profiles.${key}`)}
                    </span>
                  </label>
                );
              })}
            </div>
            {errors.perfil && (
              <span className={errClass}>{t('demoForm.profileError')}</span>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="volumen" className={labelClass}>
              {t('demoForm.volume')} {optMark}
            </label>
            <ChevronSelect
              id="volumen"
              value={values.volumen}
              onChange={v => update('volumen', v)}
            >
              <option value="">{t('demoForm.select')}</option>
              {(Object.keys(VOLUMES) as Volume[]).map(o => (
                <option key={o} value={o}>
                  {t(`demoForm.volumes.${o}`)}
                </option>
              ))}
            </ChevronSelect>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="equipo" className={labelClass}>
              {t('demoForm.teamSize')} {optMark}
            </label>
            <ChevronSelect
              id="equipo"
              value={values.equipo}
              onChange={v => update('equipo', v)}
            >
              <option value="">{t('demoForm.select')}</option>
              {(Object.keys(TEAM_SIZES) as TeamSize[]).map(o => (
                <option key={o} value={o}>
                  {t(`demoForm.teamSizes.${o}`)}
                </option>
              ))}
            </ChevronSelect>
          </div>

          <div className="flex flex-col gap-2 md:col-span-2">
            <label htmlFor="mensaje" className={labelClass}>
              {t('demoForm.message')} {optMark}
            </label>
            <textarea
              id="mensaje"
              placeholder={t('demoForm.messagePlaceholder')}
              value={values.mensaje}
              onChange={e => update('mensaje', e.target.value)}
              className={`${fieldClass(!!errors.mensaje)} min-h-29.5 resize-y leading-relaxed`}
            />
            {errors.mensaje && (
              <span className={errClass}>
                {t('contactForm.messageTooLong', {
                  max: CONTACT_LIMITS.message,
                })}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2 md:col-span-2">
            <div className="mt-1 flex items-start gap-2.75">
              <input
                id="consent"
                type="checkbox"
                checked={values.consent}
                onChange={e => update('consent', e.target.checked)}
                className="mt-0.5 size-4.5 shrink-0 cursor-pointer accent-primary"
              />
              <label
                htmlFor="consent"
                className="text-xs leading-snug font-medium text-muted"
              >
                {t.rich('demoForm.consent', {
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
              t('demoForm.submit')
            )}
          </PublicButton>
          <span className="flex items-center gap-1.75 text-xs text-muted">
            <ShieldIcon className="size-3.75 text-faint" strokeWidth={2.1} />
            {t('demoForm.noCommitment')}
          </span>
        </div>
      </form>
    </div>
  );
}
