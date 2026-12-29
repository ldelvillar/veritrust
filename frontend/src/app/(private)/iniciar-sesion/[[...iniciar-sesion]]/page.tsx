import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SignIn } from '@clerk/nextjs';

import AuthShell from '@/app/_components/AuthShell';
import { clerkAppearance } from '@/config/clerk';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth');
  return { title: t('signInTitle'), robots: { index: false } };
}

export default function SignInPage() {
  return (
    <AuthShell legalNotice>
      <SignIn appearance={clerkAppearance} />
    </AuthShell>
  );
}
