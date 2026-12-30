'use client';

import { useEffect, useState } from 'react';
import { Show, SignInButton } from '@clerk/nextjs';
import { useTranslations } from 'next-intl';

import LocaleLink from '@/components/LocaleLink';
import LocalePicker from '@/components/layout/LocalePicker';
import PublicButton from '@/components/PublicButton';
import Logo from '@/assets/Logo';
import Wordmark from '@/components/Wordmark';

const navLinks = [
  { href: '/#como-funciona', key: 'howItWorks' },
  { href: '/ejemplo', key: 'example' },
  { href: '/bulos', key: 'myths' },
  { href: '/#casos', key: 'useCases' },
  { href: '/#precios', key: 'pricing' },
] as const;

export default function Header() {
  const t = useTranslations('nav');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const closeMenu = () => setIsMenuOpen(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!isMenuOpen) {
      document.body.style.overflow = '';
      return;
    }

    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = '';
    };
  }, [isMenuOpen]);

  return (
    <header
      className={`sticky top-0 z-50 w-full border-b bg-white transition-[border-color,box-shadow] duration-200 ${
        scrolled
          ? 'border-border shadow-[0_4px_20px_rgba(18,33,31,0.05)]'
          : 'border-transparent'
      }`}
    >
      <nav
        aria-label={t('label')}
        className="mx-auto flex h-15 w-full max-w-345 items-center gap-3.5 px-5 md:px-7"
      >
        <LocaleLink
          href="/"
          className="flex items-center gap-2.25"
          onClick={closeMenu}
        >
          <Logo className="size-4.75" />
          <Wordmark className="text-2xl" />
        </LocaleLink>

        <div className="mx-auto hidden items-center gap-1 lg:flex">
          {navLinks.map(link => (
            <LocaleLink
              key={link.href}
              href={link.href}
              className="px-3 py-2 text-xs font-semibold tracking-[0.05em] text-muted uppercase transition hover:text-primary"
            >
              {t(link.key)}
            </LocaleLink>
          ))}
        </div>

        <div className="hidden items-center gap-3.5 lg:flex">
          <Show when="signed-out">
            <SignInButton forceRedirectUrl="/app/analisis">
              <button className="cursor-pointer px-2.5 py-2 text-xs font-semibold tracking-[0.05em] text-body uppercase transition hover:text-primary">
                {t('signIn')}
              </button>
            </SignInButton>
          </Show>
          <Show when="signed-in">
            <LocaleLink
              href="/app/analisis"
              className="px-2.5 py-2 text-xs font-semibold tracking-[0.05em] text-body uppercase transition hover:text-primary"
            >
              {t('goToApp')}
            </LocaleLink>
          </Show>
          <LocalePicker />
          <PublicButton href="/contacto">{t('contact')}</PublicButton>
        </div>

        <button
          type="button"
          className="ml-auto inline-flex items-center justify-center rounded-md border border-border px-3 py-2 text-sm font-medium transition hover:bg-surface lg:hidden"
          aria-expanded={isMenuOpen}
          aria-controls="mobile-nav"
          aria-label={t('openMenu')}
          onClick={() => setIsMenuOpen(prev => !prev)}
        >
          {isMenuOpen ? t('close') : t('menu')}
        </button>
      </nav>

      {isMenuOpen && (
        <div
          id="mobile-nav"
          className="fixed inset-0 z-70 flex h-dvh min-h-screen flex-col overflow-y-auto bg-white px-4 pt-6 pb-6 lg:hidden"
        >
          <div className="mb-5 flex items-center justify-between border-b border-border pb-4">
            <LocaleLink
              href="/"
              className="flex items-center gap-2.25"
              onClick={closeMenu}
            >
              <Logo className="size-4.75" />
              <Wordmark className="text-2xl" />
            </LocaleLink>
            <button
              type="button"
              className="rounded-md border border-border px-3 py-2 text-sm font-medium transition hover:bg-surface"
              aria-label={t('closeMenu')}
              onClick={closeMenu}
            >
              {t('close')}
            </button>
          </div>

          <div className="flex flex-1 flex-col gap-2">
            {navLinks.map(link => (
              <LocaleLink
                key={link.href}
                href={link.href}
                className="rounded-md px-2 py-2 font-semibold text-body transition duration-200 hover:bg-surface hover:text-primary"
                onClick={closeMenu}
              >
                {t(link.key)}
              </LocaleLink>
            ))}

            <LocalePicker className="mx-2 mt-2" />

            <div className="mt-2 flex flex-col gap-2 border-t border-border pt-3">
              <Show when="signed-out">
                <SignInButton forceRedirectUrl="/app/analisis">
                  <button
                    className="h-11 cursor-pointer px-4 text-sm font-medium transition duration-300 hover:text-primary"
                    onClick={closeMenu}
                  >
                    {t('signIn')}
                  </button>
                </SignInButton>
              </Show>
              <Show when="signed-in">
                <LocaleLink
                  href="/app/analisis"
                  className="h-11 pt-2 text-center text-sm font-medium transition duration-300 hover:text-primary"
                  onClick={closeMenu}
                >
                  {t('goToApp')}
                </LocaleLink>
              </Show>
              <PublicButton
                href="/contacto"
                className="h-11 w-full"
                onClick={closeMenu}
              >
                {t('contact')}
              </PublicButton>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
