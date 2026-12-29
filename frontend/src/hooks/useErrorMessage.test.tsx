import { renderHook } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/apiClient';
import polish from '../../messages/pl.json';
import { useErrorMessage } from './useErrorMessage';

const messageOf = (error: unknown) =>
  renderHook(() => useErrorMessage(), {
    wrapper: ({ children }) => (
      <NextIntlClientProvider locale="pl" messages={polish}>
        {children}
      </NextIntlClientProvider>
    ),
  }).result.current(error);

describe('useErrorMessage', () => {
  it("words the API's error in the person's language, not in the API's Spanish", () => {
    expect(
      messageOf(
        new ApiError('Análisis no encontrado.', 'ANALYSIS_NOT_FOUND', 404)
      )
    ).toBe(polish.apiError.ANALYSIS_NOT_FOUND);
  });

  it.each(['NEW_CODE', null])('has a general wording for the code %j', code => {
    expect(messageOf(new ApiError('Algo falló.', code, 500))).toBe(
      polish.common.unknownError
    );
  });

  it('blames the connection when no answer arrived', () => {
    expect(messageOf(new TypeError('fetch failed'))).toBe(
      polish.common.connectionError
    );
  });
});
