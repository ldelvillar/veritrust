import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, fetchJsonWithAuth } from '@/lib/apiClient';
import { useApiQuery } from './useApiQuery';

vi.mock('@clerk/nextjs', () => ({
  useAuth: () => ({ getToken: vi.fn(async () => 'jwt-123') }),
}));

vi.mock('@/lib/apiClient', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/apiClient')>();
  return { ...actual, fetchJsonWithAuth: vi.fn() };
});

const mockedFetch = vi.mocked(fetchJsonWithAuth);

// Fresh SWR cache per render so results don't leak between tests.
const wrapper = ({ children }: { children: ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
    {children}
  </SWRConfig>
);

describe('useApiQuery', () => {
  beforeEach(() => {
    mockedFetch.mockReset();
  });

  it('returns data and a null error on success', async () => {
    mockedFetch.mockResolvedValueOnce({ status: 'ready' });

    const { result } = renderHook(
      () => useApiQuery<{ status: string }>('/healthz'),
      { wrapper }
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual({ status: 'ready' });
    expect(result.current.error).toBeNull();
  });

  it('preserves the typed ApiError (code intact) when the request fails', async () => {
    mockedFetch.mockRejectedValueOnce(
      new ApiError('No disponible', 'SERVICE_UNAVAILABLE', 503)
    );

    const { result } = renderHook(() => useApiQuery('/dashboard/summary'), {
      wrapper,
    });

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.error).toBeInstanceOf(ApiError);
    expect((result.current.error as ApiError).code).toBe('SERVICE_UNAVAILABLE');
    expect(result.current.data).toBeNull();
  });

  it('wraps a non-Error throw in a generic Error', async () => {
    mockedFetch.mockRejectedValueOnce('plain string failure');

    const { result } = renderHook(() => useApiQuery('/history'), { wrapper });

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.error?.message).toBe('Error desconocido.');
  });

  it('trusts server fallback data on a cold cache without refetching on mount', async () => {
    const { result } = renderHook(
      () => useApiQuery('/history', { fallbackData: { items: ['fresh'] } }),
      { wrapper }
    );

    // SWR schedules the mount revalidation on the next animation frame; give it time to fire.
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(mockedFetch).not.toHaveBeenCalled();
    expect(result.current.data).toEqual({ items: ['fresh'] });
  });

  it('keeps showing server fallback data, not a loading state, while it refreshes', async () => {
    let resolve: (value: unknown) => void = () => {};
    mockedFetch.mockReturnValueOnce(new Promise(r => (resolve = r)));
    const { result } = renderHook(
      () => useApiQuery('/history', { fallbackData: { items: ['fresh'] } }),
      { wrapper }
    );

    act(() => void result.current.refetch());
    await waitFor(() => expect(mockedFetch).toHaveBeenCalledTimes(1));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toEqual({ items: ['fresh'] });

    act(() => resolve({ items: ['newer'] }));
    await waitFor(() =>
      expect(result.current.data).toEqual({ items: ['newer'] })
    );
  });

  it('reports loading again once it returns to the path it mounted with', async () => {
    mockedFetch.mockResolvedValueOnce({ items: ['other'] });
    const { result, rerender } = renderHook(
      ({ path }) => useApiQuery(path, { fallbackData: { items: ['fresh'] } }),
      { wrapper, initialProps: { path: '/history' } }
    );
    rerender({ path: '/history?verdict=fake' });
    await waitFor(() =>
      expect(result.current.data).toEqual({ items: ['other'] })
    );

    mockedFetch.mockReturnValueOnce(new Promise(() => {}));
    rerender({ path: '/history' });
    act(() => void result.current.refetch());

    await waitFor(() => expect(result.current.isLoading).toBe(true));
  });

  it('reports loading while it retries after an error on the path it mounted with', async () => {
    mockedFetch.mockRejectedValueOnce(new Error('Caído'));
    const { result } = renderHook(
      () => useApiQuery('/history', { fallbackData: { items: ['fresh'] } }),
      { wrapper }
    );
    act(() => void result.current.refetch());
    await waitFor(() => expect(result.current.error).not.toBeNull());

    mockedFetch.mockReturnValueOnce(new Promise(() => {}));
    act(() => void result.current.refetch());

    await waitFor(() => expect(result.current.isLoading).toBe(true));
  });

  it('refetches on mount when a cached copy would hide the server fallback data', async () => {
    mockedFetch.mockResolvedValueOnce({ items: ['fresh'] });
    const warmCache = new Map([['/history', { data: { items: ['stale'] } }]]);
    const warmWrapper = ({ children }: { children: ReactNode }) => (
      <SWRConfig value={{ provider: () => warmCache, dedupingInterval: 0 }}>
        {children}
      </SWRConfig>
    );

    const { result } = renderHook(
      () => useApiQuery('/history', { fallbackData: { items: ['fresh'] } }),
      { wrapper: warmWrapper }
    );

    await waitFor(() =>
      expect(result.current.data).toEqual({ items: ['fresh'] })
    );
    expect(mockedFetch).toHaveBeenCalledTimes(1);
  });

  it('does not fetch when the path is null', async () => {
    const { result } = renderHook(() => useApiQuery(null), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockedFetch).not.toHaveBeenCalled();
    expect(result.current.data).toBeNull();
    expect(result.current.error).toBeNull();
  });
});
