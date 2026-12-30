import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, fetchJsonWithAuth } from '@/lib/apiClient';
import { IntlWrapper, spanish } from '@/test/intl';
import { useAnalysisSubmission } from './useAnalysisSubmission';

const push = vi.fn();

vi.mock('@clerk/nextjs', () => ({
  useAuth: () => ({ getToken: vi.fn(async () => 'jwt-123') }),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}));

vi.mock('@/lib/historyCache', () => ({
  refreshHistory: vi.fn(),
}));

vi.mock('@/lib/apiClient', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/apiClient')>();
  return { ...actual, fetchJsonWithAuth: vi.fn(), postFormWithAuth: vi.fn() };
});

const mockedFetch = vi.mocked(fetchJsonWithAuth);

const BODY = { source_type: 'text' as const, text: 'Un titular dudoso.' };

const NO_PREVIOUS = { previous: null };
const PREVIOUS = {
  analysis_id: 'old',
  status: 'done',
  created_at: '2026-12-12T10:00:00Z',
};

describe('useAnalysisSubmission', () => {
  beforeEach(() => {
    mockedFetch.mockReset();
    push.mockReset();
  });

  it('navigates to the new report on success', async () => {
    mockedFetch.mockResolvedValueOnce(NO_PREVIOUS);
    mockedFetch.mockResolvedValueOnce({
      status: 'pending',
      analysis_id: 'abc',
    });

    const { result } = renderHook(() => useAnalysisSubmission(), {
      wrapper: IntlWrapper,
    });

    await act(async () => {
      await result.current.submit(BODY);
    });

    expect(push).toHaveBeenCalledWith('/app/analisis/abc');
    expect(result.current.error).toBeNull();
  });

  it('reports the missing id instead of navigating to an undefined report', async () => {
    mockedFetch.mockResolvedValueOnce(NO_PREVIOUS);
    mockedFetch.mockResolvedValueOnce({ status: 'pending' });

    const { result } = renderHook(() => useAnalysisSubmission(), {
      wrapper: IntlWrapper,
    });

    await act(async () => {
      await result.current.submit(BODY);
    });

    expect(push).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(result.current.error).toBe(
        'No se generó un ID de análisis válido.'
      )
    );
  });

  it('keeps the ApiError message distinct from the missing-id message', async () => {
    mockedFetch.mockResolvedValueOnce(NO_PREVIOUS);
    mockedFetch.mockRejectedValueOnce(
      new ApiError('Too many requests.', 'RATE_LIMIT', 429)
    );

    const { result } = renderHook(() => useAnalysisSubmission(), {
      wrapper: IntlWrapper,
    });

    await act(async () => {
      await result.current.submit(BODY);
    });

    expect(push).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(result.current.error).toBe(spanish('apiError')('RATE_LIMIT'))
    );
  });

  it('stops at a previous analysis until the user asks for another one', async () => {
    mockedFetch.mockResolvedValueOnce({ previous: PREVIOUS });

    const { result } = renderHook(() => useAnalysisSubmission(), {
      wrapper: IntlWrapper,
    });
    await act(() => result.current.submit(BODY));

    expect(result.current.previous).toEqual(PREVIOUS);
    expect(mockedFetch).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();

    mockedFetch.mockResolvedValueOnce({
      status: 'pending',
      analysis_id: 'new',
    });
    await act(() => result.current.submitAgain());

    expect(mockedFetch).toHaveBeenLastCalledWith(
      expect.any(Function),
      '/analysis',
      { method: 'POST', body: BODY }
    );
    expect(push).toHaveBeenCalledWith('/app/analisis/new');
    expect(result.current.previous).toBeNull();
  });

  it('submits anyway when the lookup fails', async () => {
    mockedFetch.mockRejectedValueOnce(new ApiError('Down.', null, 500));
    mockedFetch.mockResolvedValueOnce({
      status: 'pending',
      analysis_id: 'abc',
    });

    const { result } = renderHook(() => useAnalysisSubmission(), {
      wrapper: IntlWrapper,
    });
    await act(() => result.current.submit(BODY));

    expect(push).toHaveBeenCalledWith('/app/analisis/abc');
  });
});
