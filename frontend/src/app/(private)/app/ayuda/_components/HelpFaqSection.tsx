import { useTranslations } from 'next-intl';

import HelpFaq from './HelpFaq';

import type { HelpFaqItem } from '../helpContent';

interface HelpFaqSectionProps {
  faq: HelpFaqItem[];
}

export default function HelpFaqSection({ faq }: HelpFaqSectionProps) {
  const t = useTranslations('help');

  return (
    <>
      <div className="mt-10 mb-2" id="faq">
        <div className="mb-1 text-xs font-bold tracking-[0.13em] text-primary uppercase">
          {t('faqEyebrow')}
        </div>
        <h2 className="text-xl font-bold tracking-[-0.02em] text-ink">
          {t('faqTitle')}
        </h2>
        <p className="mt-1 text-sm text-muted">{t('faqText')}</p>
      </div>

      <div className="mt-4">
        <HelpFaq items={faq} />
      </div>
    </>
  );
}
