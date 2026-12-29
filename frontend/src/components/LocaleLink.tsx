'use client';

import Link from 'next/link';
import type { ComponentProps } from 'react';

import { PrefixedLink } from '@/i18n/navigation';
import { isSpanishOnly, isUnprefixed } from '@/i18n/paths';

type LocaleLinkProps = Omit<ComponentProps<typeof Link>, 'href' | 'locale'> & {
  href: string;
};

/** Link that stays in the visitor's language when its page exists in it. */
export default function LocaleLink({ href, ...props }: LocaleLinkProps) {
  if (!href.startsWith('/') || isUnprefixed(href) || isSpanishOnly(href)) {
    return <Link href={href} {...props} />;
  }
  return <PrefixedLink href={href} {...props} />;
}
