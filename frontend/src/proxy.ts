import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import createIntlMiddleware from 'next-intl/middleware';

import { SIGN_IN_URL, SIGN_UP_URL } from '@/config/auth';
import { isUnprefixed } from '@/i18n/paths';
import { routing } from '@/i18n/routing';

const isProtectedRoute = createRouteMatcher(['/app(.*)']);
// Files and endpoints the matcher below lets through, which have no language.
const isLanguageless = createRouteMatcher([
  '/(robots.txt|sitemap.xml)',
  '/(api|trpc|__clerk)(.*)',
]);

const routeLocale = createIntlMiddleware(routing);

export default clerkMiddleware(
  async (auth, req) => {
    if (isProtectedRoute(req)) await auth.protect();
    if (isUnprefixed(req.nextUrl.pathname) || isLanguageless(req)) return;
    return routeLocale(req);
  },
  { signInUrl: SIGN_IN_URL, signUpUrl: SIGN_UP_URL }
);

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
};
