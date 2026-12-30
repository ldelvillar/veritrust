import { useLocale, useTranslations } from 'next-intl';

import Logo from '@/assets/Logo';
import LocaleLink from '@/components/LocaleLink';
import { DEFAULT_LOCALE } from '@/i18n/locales';
import { isSpanishOnly } from '@/i18n/paths';

const columns = [
  {
    key: 'footer.product',
    links: [
      { key: 'nav.howItWorks', href: '/#como-funciona' },
      { key: 'footer.features', href: '/#features' },
      { key: 'nav.pricing', href: '/#precios' },
      { key: 'footer.sampleReport', href: '/ejemplo' },
      { key: 'footer.healthMyths', href: '/bulos' },
      { key: 'footer.analyze', href: '/app/analisis' },
    ],
  },
  {
    key: 'nav.useCases',
    links: [
      { key: 'footer.journalists', href: '/#casos' },
      { key: 'footer.publicHealth', href: '/#casos' },
      { key: 'footer.institutions', href: '/#casos' },
      { key: 'footer.faq', href: '/#faq' },
    ],
  },
  {
    key: 'footer.company',
    links: [
      { key: 'nav.contact', href: '/contacto' },
      { key: 'footer.requestDemo', href: '/demo' },
      { key: 'footer.privacy', href: '/politica-de-privacidad' },
      { key: 'footer.termsShort', href: '/terminos-y-condiciones' },
    ],
  },
] as const;

const bottomLinks = [
  { key: 'footer.legalNotice', href: '/aviso-legal' },
  { key: 'footer.terms', href: '/terminos-y-condiciones' },
  { key: 'footer.privacyPolicy', href: '/politica-de-privacidad' },
] as const;

export default function Footer() {
  const t = useTranslations();
  const locale = useLocale();
  const linkLanguage = (href: string) =>
    locale !== DEFAULT_LOCALE && isSpanishOnly(href)
      ? DEFAULT_LOCALE
      : undefined;

  return (
    <footer className="bg-ink pt-16 pb-7.5 text-white">
      <div className="mx-auto w-full max-w-345 px-5 md:px-8">
        <div className="mb-12 grid gap-10 md:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div>
            <LocaleLink href="/" className="flex items-center gap-2">
              <Logo className="h-6 w-auto" />
              <span className="font-display text-lg font-semibold text-white italic">
                VeriTrust
              </span>
            </LocaleLink>
            <p className="mt-4 max-w-70 text-sm leading-relaxed text-white/60">
              {t('footer.tagline')}
            </p>
          </div>

          {columns.map(column => (
            <div key={column.key}>
              <p className="mb-4 text-sm font-bold tracking-[0.06em] text-white uppercase">
                {t(column.key)}
              </p>
              {column.links.map(link => (
                <LocaleLink
                  key={link.key}
                  href={link.href}
                  hrefLang={linkLanguage(link.href)}
                  className="mb-2.75 block text-sm text-white/60 transition duration-150 hover:text-white"
                >
                  {t(link.key)}
                </LocaleLink>
              ))}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3.5 border-t border-white/10 pt-6">
          <p className="text-sm text-white/60">{t('footer.disclaimer')}</p>
          <div className="flex flex-wrap gap-x-5.5 gap-y-2">
            {bottomLinks.map(link => (
              <LocaleLink
                key={link.key}
                href={link.href}
                hrefLang={linkLanguage(link.href)}
                className="text-sm text-white/60 transition duration-150 hover:text-white"
              >
                {t(link.key)}
              </LocaleLink>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
