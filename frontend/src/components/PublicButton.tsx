import type { ComponentProps, ReactNode, Ref } from 'react';

import LocaleLink from '@/components/LocaleLink';

export type PublicButtonVariant = 'primary' | 'light' | 'outline' | 'soft';
export type PublicButtonSize = 'md' | 'lg' | 'card';

const base =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer no-underline transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

const caps =
  'rounded-xs uppercase tracking-[0.09em] font-bold text-xs [&_svg]:size-3.5';

const sizes: Record<PublicButtonSize, string> = {
  md: `${caps} px-5 py-2`,
  lg: `${caps} px-[22px] py-[9px]`,
  card: 'h-12 rounded-md px-5.5 text-base font-semibold',
};

const variants: Record<PublicButtonVariant, string> = {
  primary:
    'bg-primary text-white hover:bg-primary-strong focus-visible:outline-primary',
  light:
    'bg-white text-primary-strong hover:bg-surface-subtle focus-visible:outline-white',
  outline:
    'border border-white/45 text-white hover:border-white hover:bg-white/12 focus-visible:outline-white',
  soft: 'bg-white text-body border border-line-strong hover:border-primary hover:text-primary-strong focus-visible:outline-primary',
};

const cx = (...classes: (string | undefined | false)[]) =>
  classes.filter(Boolean).join(' ');

interface CommonProps {
  variant?: PublicButtonVariant;
  size?: PublicButtonSize;
  className?: string;
  children: ReactNode;
}

type PublicButtonAsButton = CommonProps &
  Omit<ComponentProps<'button'>, keyof CommonProps> & {
    href?: undefined;
    ref?: Ref<HTMLButtonElement>;
  };

type PublicButtonAsLink = CommonProps &
  Omit<ComponentProps<typeof LocaleLink>, keyof CommonProps> & {
    href: ComponentProps<typeof LocaleLink>['href'];
    ref?: Ref<HTMLAnchorElement>;
  };

type PublicButtonProps = PublicButtonAsButton | PublicButtonAsLink;

export default function PublicButton({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}: PublicButtonProps) {
  const classes = cx(base, sizes[size], variants[variant], className);

  if (props.href !== undefined) {
    return (
      <LocaleLink className={classes} {...props}>
        {children}
      </LocaleLink>
    );
  }

  const { type = 'button', ...buttonProps } = props;
  return (
    <button type={type} className={classes} {...buttonProps}>
      {children}
    </button>
  );
}
