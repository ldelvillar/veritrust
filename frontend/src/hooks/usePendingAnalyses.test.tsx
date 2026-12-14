import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePendingAnalyses } from './usePendingAnalyses';

const { useApiQueryMock } = vi.hoisted(() => ({ useApiQueryMock: vi.fn() }));

vi.mock('@/hooks/useApiQuery', () => ({
  useApiQuery: useApiQueryMock,
}));

let isSignedIn: boolean;
vi.mock('@clerk/nextjs', () => ({
  useAuth: () => ({ isSignedIn }),
}));

let pathname: string;
vi.mock('next/navigation', () => ({
  usePathname: () => pathname,
}));

type PendingResponse = { count: number; newest_analysis_id: string | null };

const refetch = vi.fn(async () => {});
let response: PendingResponse | null;

describe('usePendingAnalyses', () => {
  beforeEach(() => {
    isSignedIn = true;
    pathname = '/app/dashboard';
    response = null;
    refetch.mockClear();
    useApiQueryMock.mockReset();
    useApiQueryMock.mockImplementation(() => ({
      data: response,
      isLoading: false,
      error: null,
      refetch,
    }));
  });

  it('disables the query while signed out', () => {
    isSignedIn = false;
    renderHook(() => usePendingAnalyses());

    expect(useApiQueryMock).toHaveBeenCalledWith(null, expect.any(Object));
  });
});
