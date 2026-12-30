import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import ArrowRightIcon from '@/assets/ArrowRight';
import BellIcon from '@/assets/Bell';
import ClockIcon from '@/assets/Clock';
import MailIcon from '@/assets/Mail';
import NewspaperIcon from '@/assets/Newspaper';
import PhoneIcon from '@/assets/Phone';
import PinIcon from '@/assets/Pin';
import ContactForm from './_components/ContactForm';
import LocaleLink from '@/components/LocaleLink';
import JsonLd from '@/components/JsonLd';
import { SITE_CONFIG } from '@/config/site';
import type { Locale } from '@/i18n/locales';
import { pageJsonLd, publicMetadata, siteTexts } from '@/lib/seo';

interface ContactoPageProps {
  params: Promise<{ locale: Locale }>;
}

async function contactPage(locale: Locale) {
  const t = await getTranslations({ locale, namespace: 'contact' });
  return {
    path: '/contacto',
    title: t('metaTitle'),
    description: t('metaDescription'),
    site: await siteTexts(locale),
  };
}

export async function generateMetadata({
  params,
}: ContactoPageProps): Promise<Metadata> {
  return publicMetadata(await contactPage((await params).locale));
}

const container = 'mx-auto w-full max-w-345 px-5 md:px-8';

const channels = [
  {
    Icon: MailIcon,
    title: 'salesTitle',
    desc: 'salesText',
    href: '/demo',
  },
  {
    Icon: BellIcon,
    title: 'supportTitle',
    desc: 'supportText',
    href: `mailto:${SITE_CONFIG.email}`,
  },
  {
    Icon: NewspaperIcon,
    title: 'pressTitle',
    desc: 'pressText',
    href: `mailto:${SITE_CONFIG.email}`,
  },
] as const;

export default async function ContactoPage({ params }: ContactoPageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const jsonLd = pageJsonLd(await contactPage(locale), {
    type: 'ContactPage',
    breadcrumb: t('nav.contact'),
    page: {
      mainEntity: [
        {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          email: SITE_CONFIG.email,
          telephone: SITE_CONFIG.phone,
          name: `${t('contact.supportTitle')} VeriTrust`,
          availableLanguage: ['Spanish', 'English'],
        },
        {
          '@type': 'ContactPoint',
          contactType: 'public relations',
          email: SITE_CONFIG.email,
          name: `${t('contact.pressTitle')} VeriTrust`,
          availableLanguage: ['Spanish', 'English'],
        },
      ],
    },
  });

  return (
    <>
      <JsonLd data={jsonLd} />
      <section className="relative overflow-hidden bg-primary pt-16 pb-30 text-center text-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.07)_1px,transparent_1px)] bg-size-[26px_26px] opacity-60" />
        <div className="pointer-events-none absolute -top-45 -right-40 size-130 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.16),transparent_62%)]" />
        <div className="relative z-2 mx-auto max-w-180 px-5">
          <h1 className="mt-5 mb-4 font-display text-display-sm font-normal tracking-[-0.01em] text-white md:text-display-md">
            {t('contact.title')}
          </h1>
          <p className="mx-auto max-w-150 text-lg leading-relaxed text-white/90">
            {t('contact.intro')}
          </p>
        </div>
      </section>

      <section className={`${container} relative z-5 -mt-21 pb-22.5`}>
        <div className="mb-8.5 grid gap-5.5 md:grid-cols-3">
          {channels.map(({ Icon, title, desc, href }) => (
            <div
              key={title}
              className="group rounded-xs border border-line-strong bg-white px-6.5 py-7 shadow-[0_1px_2px_rgba(18,33,31,0.05),0_4px_14px_rgba(18,33,31,0.04)] transition hover:-translate-y-0.75 hover:border-line-strong hover:shadow-[0_1px_2px_rgba(18,33,31,0.05),0_10px_30px_rgba(18,33,31,0.06)]"
            >
              <div className="mb-4.5 grid size-12 place-items-center rounded-xs bg-primary-soft text-accent">
                <Icon className="size-5.75" />
              </div>
              <h2 className="mb-1.75 text-lg font-bold text-ink">
                {t(`contact.${title}`)}
              </h2>
              <p className="mb-3.5 text-sm leading-snug text-muted">
                {t(`contact.${desc}`)}
              </p>
              <LocaleLink
                href={href}
                className="inline-flex items-center gap-1.75 text-sm font-semibold text-accent transition hover:text-primary"
              >
                {href === '/demo' ? t('footer.requestDemo') : SITE_CONFIG.email}
                <ArrowRightIcon
                  className="size-4 transition group-hover:translate-x-0.75"
                  strokeWidth={2.1}
                />
              </LocaleLink>
            </div>
          ))}
        </div>

        <div className="grid items-start gap-6.5 md:grid-cols-2">
          <ContactForm />

          <div className="rounded-xs border border-line-strong bg-white px-8 py-8.5 shadow-[0_1px_2px_rgba(18,33,31,0.05),0_10px_30px_rgba(18,33,31,0.06)]">
            <h2 className="font-display text-2xl leading-[1.1] font-normal tracking-[-0.005em] text-ink">
              {t('contact.otherTitle')}
            </h2>
            <p className="mt-1.5 mb-6 text-sm leading-snug text-muted">
              {t('contact.otherText')}
            </p>

            <div className="flex items-start gap-3.5 pt-1 pb-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xs bg-surface text-accent">
                <MailIcon className="size-4.75" />
              </span>
              <div>
                <h3 className="mb-0.5 text-sm font-bold text-ink">
                  {t('contact.generalEmail')}
                </h3>
                <a
                  href={`mailto:${SITE_CONFIG.email}`}
                  className="text-sm font-semibold text-accent hover:underline"
                >
                  {SITE_CONFIG.email}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3.5 border-t border-line py-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xs bg-surface text-accent">
                <PhoneIcon className="size-4.75" />
              </span>
              <div>
                <h3 className="mb-0.5 text-sm font-bold text-ink">
                  {t('contact.phone')}
                </h3>
                <p className="text-sm text-muted">{SITE_CONFIG.phone}</p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 border-t border-line py-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xs bg-surface text-accent">
                <PinIcon className="size-4.75" />
              </span>
              <div>
                <h3 className="mb-0.5 text-sm font-bold text-ink">
                  {t('contact.location')}
                </h3>
                <p className="text-sm text-muted">
                  {t('contact.locationText')}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 border-t border-line py-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xs bg-surface text-accent">
                <ClockIcon className="size-4.75" />
              </span>
              <div>
                <h3 className="mb-0.5 text-sm font-bold text-ink">
                  {t('contact.responseTime')}
                </h3>
                <p className="text-sm text-muted">
                  {t('contact.responseTimeText')}
                </p>
              </div>
            </div>

            <div
              role="img"
              aria-label={t('contact.map')}
              className="relative mt-5.5 h-42.5 overflow-hidden rounded-xs border border-line-strong bg-[linear-gradient(0deg,rgba(12,79,82,0.06),rgba(12,79,82,0.06)),repeating-linear-gradient(0deg,var(--color-line)_0_1px,transparent_1px_34px),repeating-linear-gradient(90deg,var(--color-line)_0_1px,transparent_1px_34px),var(--color-surface-subtle)]"
            >
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-full text-primary">
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="size-8.5 drop-shadow-[0_6px_10px_rgba(12,79,82,0.35)]"
                >
                  <path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
                </svg>
              </span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
