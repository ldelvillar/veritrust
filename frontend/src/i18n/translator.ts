import type { useTranslations } from 'next-intl';

/** The `t` function of one namespace, for helpers that are not components. */
export type Translator<
  Namespace extends NonNullable<Parameters<typeof useTranslations>[0]>,
> = ReturnType<typeof useTranslations<Namespace>>;
