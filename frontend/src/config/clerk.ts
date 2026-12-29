import type { SignIn } from '@clerk/nextjs';
import type { ComponentProps } from 'react';

type ClerkAppearance = NonNullable<ComponentProps<typeof SignIn>['appearance']>;

const sharedVariables = {
  colorForeground: 'var(--color-ink)',
  colorMutedForeground: 'var(--color-muted)',
  colorInput: 'var(--color-surface-subtle)',
  colorInputForeground: 'var(--color-ink)',
  colorDanger: 'var(--color-danger)',
  colorSuccess: 'var(--color-success)',
  colorPrimary: 'var(--color-primary)',
};

export const clerkAppearance: ClerkAppearance = {
  options: {
    socialButtonsVariant: 'blockButton',
    logoPlacement: 'inside',
    logoImageUrl: '/images/logo-1316x1316-no-bg.png',
    showOptionalFields: true,
  },
  variables: {
    ...sharedVariables,
    colorBackground: 'white',
    colorBorder: 'var(--color-line-strong)',
    colorRing: 'var(--color-primary-soft-strong)',
    borderRadius: '2px',
  },
  elements: {
    cardBox:
      'w-full max-w-101 rounded-xs border border-line-strong shadow-[0_1px_2px_rgba(18,33,31,.05),0_18px_48px_rgba(18,33,31,.08)]',
    card: 'px-9 pt-8.5 pb-7.5 shadow-none max-[460px]:px-5.5',
    headerTitle: 'font-display text-3xl leading-tight font-normal text-ink',
    headerSubtitle: 'text-sm text-muted',
    socialButtonsBlockButton:
      'h-10.5 rounded-xs border border-line-strong shadow-none hover:border-primary hover:bg-surface-subtle',
    dividerLine: 'bg-line',
    dividerText: 'text-xs font-bold tracking-[0.12em] text-faint uppercase',
    formFieldLabel: 'text-sm font-semibold text-ink',
    formFieldInput:
      'h-10.5 rounded-xs border border-line-strong bg-surface-subtle shadow-none focus:border-primary focus:bg-white focus:ring-3 focus:ring-primary-soft-strong',
    formButtonPrimary:
      'h-10.5 rounded-xs bg-primary text-xs font-bold tracking-[0.09em] uppercase shadow-none after:hidden hover:bg-primary-strong',
    otpCodeFieldInput: 'rounded-xs',
    footer: 'bg-surface-subtle',
    footerActionLink: 'font-semibold text-primary hover:text-primary-strong',
  },
};

// Clerk's menus and dialogs inside the app, whose colours follow its theme.
export const clerkAppAppearance = {
  variables: {
    ...sharedVariables,
    colorPrimaryForeground: 'var(--color-card)',
    colorMuted: 'var(--color-surface-subtle)',
    colorBackground: 'var(--color-card)',
    colorNeutral: 'var(--color-ink)',
  },
} satisfies ClerkAppearance;
