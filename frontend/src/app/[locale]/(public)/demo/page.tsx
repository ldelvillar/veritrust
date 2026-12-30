import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import Arrow from '@/assets/Arrow';
import CodeIcon from '@/assets/Code';
import ScanIcon from '@/assets/Scan';
import ShieldIcon from '@/assets/Shield';
import UploadIcon from '@/assets/Upload';
import DemoForm from './_components/DemoForm';
import JsonLd from '@/components/JsonLd';
import LocaleLink from '@/components/LocaleLink';
import { SITE_CONFIG } from '@/config/site';
import type { Locale } from '@/i18n/locales';
import { pageJsonLd, publicMetadata, siteTexts } from '@/lib/seo';

interface DemoPageProps {
  params: Promise<{ locale: Locale }>;
}

async function demoPage(locale: Locale) {
  const t = await getTranslations({ locale, namespace: 'demo' });
  return {
    path: '/demo',
    title: t('metaTitle'),
    description: t('metaDescription'),
    site: await siteTexts(locale),
  };
}

export async function generateMetadata({
  params,
}: DemoPageProps): Promise<Metadata> {
  return publicMetadata(await demoPage((await params).locale));
}

const container = 'mx-auto w-full max-w-345 px-5 md:px-8';

const benefits = [
  { Icon: ScanIcon, title: 'agentsTitle', desc: 'agentsText' },
  { Icon: CodeIcon, title: 'apiTitle', desc: 'apiText' },
  { Icon: UploadIcon, title: 'reportsTitle', desc: 'reportsText' },
  { Icon: ShieldIcon, title: 'privacyTitle', desc: 'privacyText' },
] as const;

export default async function DemoPage({ params }: DemoPageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const jsonLd = pageJsonLd(await demoPage(locale), {
    type: 'ContactPage',
    breadcrumb: t('footer.requestDemo'),
    page: {
      mainEntity: {
        '@type': 'ContactPoint',
        contactType: 'sales',
        email: SITE_CONFIG.email,
        telephone: SITE_CONFIG.phone,
        name: `${t('contact.salesTitle')} VeriTrust`,
        availableLanguage: ['Spanish', 'English'],
      },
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
            {t.rich('demo.title', {
              em: chunks => <em className="pr-1 italic">{chunks}</em>,
            })}
          </h1>
          <p className="mx-auto max-w-150 text-lg leading-relaxed text-white/90">
            {t('demo.intro')}
          </p>
        </div>
      </section>

      <section className={`${container} relative z-5 -mt-21 pb-22.5`}>
        <div className="mb-22 grid overflow-hidden rounded-xs border border-line-strong bg-white shadow-[0_24px_60px_rgba(18,33,31,0.16)] md:grid-cols-[1.35fr_0.95fr]">
          <DemoForm />

          <aside className="relative order-first overflow-hidden bg-ink px-9.5 py-11 text-white md:order-0">
            <div className="pointer-events-none absolute -right-30 -bottom-30 size-80 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.14),transparent_62%)]" />
            <div className="relative z-2">
              <h2 className="mb-2 font-display text-2xl font-normal text-white">
                {t('demo.asideTitle')}
              </h2>
              <p className="mb-7 text-sm leading-relaxed text-white/70">
                {t('demo.asideText')}
              </p>
              <ul className="flex flex-col gap-5">
                {benefits.map(({ Icon, title, desc }) => (
                  <li key={title} className="flex items-start gap-3.5">
                    <span className="grid size-9.5 shrink-0 place-items-center rounded-xs bg-white/10 text-white/80">
                      <Icon className="size-4.75" />
                    </span>
                    <div>
                      <h3 className="mb-0.75 text-base font-bold text-white">
                        {t(`demo.${title}`)}
                      </h3>
                      <p className="text-sm leading-snug text-white/66">
                        {t(`demo.${desc}`)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="mt-8 border-t border-white/[0.14] pt-7">
                <p className="text-sm leading-relaxed text-white/70">
                  {t('demo.preferFirst')}
                </p>
                <LocaleLink
                  href="/ejemplo"
                  className="mt-1.5 inline-flex items-center gap-1.5 text-base font-bold text-white underline-offset-4 hover:underline"
                >
                  {t('demo.seeReal')} <Arrow className="size-4 rotate-270" />
                </LocaleLink>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
