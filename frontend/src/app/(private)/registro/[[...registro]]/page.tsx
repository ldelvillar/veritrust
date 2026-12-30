import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SignUp } from '@clerk/nextjs';

import AuthShell from '@/app/_components/AuthShell';
import { clerkAppearance } from '@/config/clerk';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth');
  return { title: t('signUpTitle'), robots: { index: false } };
}

export default function SignUpPage() {
  return (
    <AuthShell>
      <SignUp appearance={clerkAppearance} />
    </AuthShell>
  );
}
