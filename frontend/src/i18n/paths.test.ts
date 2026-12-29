import { describe, expect, it } from 'vitest';

import { hasNoLanguageChoice, isSpanishOnly, isUnprefixed } from './paths';

describe('paths', () => {
  it.each(['/bulos', '/bulos/moviles-cancer', '/aviso-legal#titular'])(
    'keeps %s in Spanish',
    path => expect(isSpanishOnly(path)).toBe(true)
  );

  it.each(['/', '/#precios', '/contacto', '/bulos-nuevos'])(
    'offers %s in every language',
    path => expect(isSpanishOnly(path)).toBe(false)
  );

  it.each(['/bulos', '/terminos-y-condiciones', '/r/token'])(
    'learns no language from a visit to %s',
    path => expect(hasNoLanguageChoice(path)).toBe(true)
  );

  it.each(['/', '/en/contacto', '/demo'])(
    'learns the language from a visit to %s',
    path => expect(hasNoLanguageChoice(path)).toBe(false)
  );

  it.each(['/app', '/app/analisis', '/registro?redirect_url=/app'])(
    'never prefixes %s',
    path => expect(isUnprefixed(path)).toBe(true)
  );

  it.each(['/', '/demo', '/applications'])('prefixes %s', path =>
    expect(isUnprefixed(path)).toBe(false)
  );
});
