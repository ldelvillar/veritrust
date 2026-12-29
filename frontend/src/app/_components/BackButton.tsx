'use client';

import { useTranslations } from 'next-intl';

import Arrow from '@/assets/Arrow';
import PublicButton from '@/components/PublicButton';

export default function BackButton() {
  const t = useTranslations('notFound');
  return (
    <PublicButton
      variant="outline"
      size="lg"
      onClick={() => window.history.back()}
    >
      <Arrow className="rotate-90" /> {t('goBack')}
    </PublicButton>
  );
}
