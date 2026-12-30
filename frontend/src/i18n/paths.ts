// Public pages that exist only in Spanish, each with the pages under it.
const SPANISH_ONLY = [
  '/bulos',
  '/aviso-legal',
  '/terminos-y-condiciones',
  '/politica-de-privacidad',
];

// Shared reports, whose links always open in Spanish whoever receives them.
const SHARED = ['/r'];

// Pages whose language comes from the visitor's choice, not from the address.
const UNPREFIXED = ['/app', '/iniciar-sesion', '/registro'];

function isUnder(path: string, roots: string[]): boolean {
  const [pathname] = path.split(/[?#]/);
  return roots.some(
    root => pathname === root || pathname.startsWith(`${root}/`)
  );
}

export const isSpanishOnly = (path: string) => isUnder(path, SPANISH_ONLY);

/** Whether the page's address says nothing about the language its reader wants. */
export const hasNoLanguageChoice = (path: string) =>
  isUnder(path, [...SPANISH_ONLY, ...SHARED]);

export const isUnprefixed = (path: string) => isUnder(path, UNPREFIXED);
