import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useThemeState } from './useTheme';

const updateMetadata = vi.fn();
let user:
  | {
      unsafeMetadata: Record<string, unknown>;
      updateMetadata: typeof updateMetadata;
    }
  | undefined;

vi.mock('@clerk/nextjs', () => ({ useUser: () => ({ user }) }));

describe('useThemeState', () => {
  beforeEach(() => {
    updateMetadata.mockReset().mockResolvedValue(undefined);
    user = { unsafeMetadata: {}, updateMetadata };
  });

  it('keeps the server theme until Clerk loads, then follows the account', () => {
    user = undefined;
    const { result, rerender } = renderHook(() => useThemeState('light'));
    expect(result.current.theme).toBe('light');
    expect(result.current.canSave).toBe(false);

    user = { unsafeMetadata: { theme: 'dark' }, updateMetadata };
    rerender();
    expect(result.current.theme).toBe('dark');
    expect(result.current.canSave).toBe(true);
  });

  it.each([{}, { theme: 'sepia' }, { theme: 3 }])(
    'follows the system when the account holds %j',
    unsafeMetadata => {
      user = { unsafeMetadata, updateMetadata };
      const { result } = renderHook(() => useThemeState('dark'));
      expect(result.current.theme).toBe('system');
    }
  );

  it('shows a choice before it is saved in the account', async () => {
    let finish = () => {};
    updateMetadata.mockReturnValue(
      new Promise<void>(resolve => (finish = resolve))
    );
    const { result } = renderHook(() => useThemeState('system'));

    let save: Promise<void> | undefined;
    act(() => {
      save = result.current.setTheme('dark');
    });
    expect(result.current.theme).toBe('dark');

    await act(async () => {
      finish();
      await save;
    });
    expect(updateMetadata).toHaveBeenCalledExactlyOnceWith({
      unsafeMetadata: { theme: 'dark' },
    });
    expect(result.current.theme).toBe('dark');
  });

  it('goes back to the account theme and says so when the save fails', async () => {
    user = { unsafeMetadata: { theme: 'light' }, updateMetadata };
    updateMetadata.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useThemeState('light'));

    await act(() => result.current.setTheme('dark'));

    expect(result.current.theme).toBe('light');
    expect(result.current.error).toMatch(/No se pudo guardar/);
  });

  it('saves one choice at a time and ends with the last one', async () => {
    const releases: (() => void)[] = [];
    updateMetadata.mockImplementation(
      () => new Promise<void>(resolve => releases.push(resolve))
    );
    const { result } = renderHook(() => useThemeState('system'));

    let saves: Promise<void>[] = [];
    await act(async () => {
      saves = [result.current.setTheme('dark')];
    });
    act(() => {
      saves.push(result.current.setTheme('light'));
      saves.push(result.current.setTheme('system'));
    });
    expect(updateMetadata).toHaveBeenCalledTimes(1);

    await act(async () => {
      releases[0]();
      await saves[1];
    });
    await act(async () => {
      releases[1]();
      await Promise.all(saves);
    });
    expect(updateMetadata.mock.calls.map(([arg]) => arg)).toEqual([
      { unsafeMetadata: { theme: 'dark' } },
      { unsafeMetadata: { theme: 'system' } },
    ]);
    expect(result.current.theme).toBe('system');
  });
});
