import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useViewerTimeZone } from './useViewerTimeZone';

describe('useViewerTimeZone', () => {
  afterEach(() => vi.restoreAllMocks());

  // The test zone is set in vitest.config.ts.
  it("is the browser's own zone", () => {
    expect(renderHook(useViewerTimeZone).result.current).toBe(
      'America/Mexico_City'
    );
  });

  it('is one dates can be written in when the browser cannot tell its zone', () => {
    const options = Intl.DateTimeFormat().resolvedOptions();
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      ...options,
      timeZone: 'No/Zone',
    });

    expect(renderHook(useViewerTimeZone).result.current).toBe('Europe/Madrid');
  });
});
