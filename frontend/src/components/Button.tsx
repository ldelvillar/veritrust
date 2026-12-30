import type { ComponentProps, ReactNode, Ref } from 'react';

import LocaleLink from '@/components/LocaleLink';

export type ButtonVariant =
  'primary' | 'ghost' | 'light' | 'outline' | 'soft' | 'danger';
export type ButtonSize = 'md' | 'lg';

const base =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer font-semibold no-underline transition-colors duration-150 [&_svg]:size-4 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

const sizes: Record<ButtonSize, string> = {
  md: 'px-[17px] py-[9px] text-sm rounded-lg',
  lg: 'px-[22px] py-[12px] text-base rounded-xl',
};

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-primary-fill text-white hover:bg-primary-fill-strong focus-visible:outline-primary',
  ghost:
    'bg-primary-soft text-primary-strong hover:bg-primary-soft-strong focus-visible:outline-primary',
  light:
    'bg-card text-primary-strong hover:bg-surface-subtle focus-visible:outline-white',
  outline:
    'border-[1.5px] border-white/40 text-white hover:border-white hover:bg-white/12 focus-visible:outline-white',
  soft: 'bg-card text-body border border-line-strong hover:border-primary hover:text-primary-strong focus-visible:outline-primary',
  // Standalone variant with its own geometry, typography and focus, without base or size.
  danger:
    'inline-flex items-center gap-2 rounded-xl border border-danger/30 bg-card px-4 py-2 text-sm font-bold text-danger-ink transition hover:bg-danger-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger-ink disabled:cursor-not-allowed disabled:opacity-50',
};

const cx = (...classes: (string | undefined | false)[]) =>
  classes.filter(Boolean).join(' ');

interface CommonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
}

type ButtonAsButton = CommonProps &
  Omit<ComponentProps<'button'>, keyof CommonProps> & {
    href?: undefined;
    ref?: Ref<HTMLButtonElement>;
  };

type ButtonAsLink = CommonProps &
  Omit<ComponentProps<typeof LocaleLink>, keyof CommonProps> & {
    href: ComponentProps<typeof LocaleLink>['href'];
    ref?: Ref<HTMLAnchorElement>;
  };

type ButtonProps = ButtonAsButton | ButtonAsLink;

export default function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}: ButtonProps) {
  const classes =
    variant === 'danger'
      ? cx(variants.danger, className)
      : cx(base, sizes[size], variants[variant], className);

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
