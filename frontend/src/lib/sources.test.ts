import { createFormatter } from 'next-intl';
import { describe, expect, it } from 'vitest';

import { sourceValues } from './sources';

describe('sourceValues', () => {
  it('joins the names as each language does', () => {
    expect(sourceValues(createFormatter({ locale: 'es' }))).toEqual({
      literature: 'PubMed y Europe PMC',
      medicines: 'openFDA y CIMA (AEMPS)',
      sources: 'PubMed, Europe PMC, openFDA y CIMA (AEMPS)',
      sourceTags: 'PubMed, Europe PMC, openFDA, CIMA (AEMPS)',
    });
    expect(sourceValues(createFormatter({ locale: 'de' })).literature).toBe(
      'PubMed und Europe PMC'
    );
  });
});
