import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { IntlWrapper } from '@/test/intl';
import { useThemeState } from './useTheme';

const updateMetadata = vi.fn();
let user:
  | {
      unsafeMetadata: Record<string, unknown>;
      updateMetadata: typeof updateMetadata;
    }
  | undefined;

// Like Clerk, a finished save leaves the hook a user that holds it.
async function save({ unsafeMetadata }: { unsafeMetadata: object }) {
  user = { unsafeMetadata: { ...unsafeMetadata }, updateMetadata };
}

vi.mock('@clerk/nextjs', () => ({ useUser: () => ({ user }) }));

describe('useThemeState', () => {
  beforeEach(() => {
    updateMetadata.mockReset().mockImplementation(save);
    user = { unsafeMetadata: {}, updateMetadata };
  });

  it('keeps the server theme until Clerk loads, then follows the account', () => {
    user = undefined;
    const { result, rerender } = renderHook(() => useThemeState('light'), {
      wrapper: IntlWrapper,
    });
    expect(result.current.theme).toBe('light');
    expect(result.current.canSave).toBe(false);

    user = { unsafeMetadata: { theme: 'dark' }, updateMetadata };
    rerender();
    expect(result.current.theme).toBe('dark');
    expect(result.current.canSave).toBe(true);

    // Signing out empties the user while the app is still on screen.
    user = undefined;
    rerender();
    expect(result.current.theme).toBe('dark');
  });

  it.each([{}, { theme: 'sepia' }, { theme: 3 }])(
    'follows the system when the account holds %j',
    unsafeMetadata => {
      user = { unsafeMetadata, updateMetadata };
      const { result } = renderHook(() => useThemeState('dark'), {
        wrapper: IntlWrapper,
      });
      expect(result.current.theme).toBe('system');
    }
  );

  it('shows a choice before it is saved in the account', async () => {
    let finish = () => {};
    updateMetadata.mockImplementation(async arg => {
      await new Promise<void>(resolve => (finish = resolve));
      await save(arg);
    });
    const { result } = renderHook(() => useThemeState('system'), {
      wrapper: IntlWrapper,
    });

    let saving: Promise<void> | undefined;
    await act(async () => {
      saving = result.current.setTheme('dark');
    });
    expect(result.current.theme).toBe('dark');

    await act(async () => {
      finish();
      await saving;
    });
    expect(updateMetadata).toHaveBeenCalledExactlyOnceWith({
      unsafeMetadata: { theme: 'dark' },
    });
    expect(result.current.theme).toBe('dark');
  });

  it('goes back to the account theme and says so when the save fails', async () => {
    user = { unsafeMetadata: { theme: 'light' }, updateMetadata };
    updateMetadata.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useThemeState('light'), {
      wrapper: IntlWrapper,
    });

    await act(() => result.current.setTheme('dark'));

    expect(result.current.theme).toBe('light');
    expect(result.current.error).toMatch(/No se pudo guardar/);
  });

  it('saves one choice at a time and ends with the last one', async () => {
    const releases: (() => void)[] = [];
    updateMetadata.mockImplementation(async arg => {
      await new Promise<void>(resolve => releases.push(resolve));
      await save(arg);
    });
    const { result } = renderHook(() => useThemeState('system'), {
      wrapper: IntlWrapper,
    });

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

  it('follows a later change made on another device', async () => {
    const { result, rerender } = renderHook(() => useThemeState('system'), {
      wrapper: IntlWrapper,
    });
    await act(() => result.current.setTheme('dark'));

    user = { unsafeMetadata: { theme: 'light' }, updateMetadata };
    rerender();
    expect(result.current.theme).toBe('light');
  });

  it('does not blame the last choice for an earlier failed save of the same theme', async () => {
    let fail = () => {};
    updateMetadata.mockImplementationOnce(
      () => new Promise<void>((_, reject) => (fail = () => reject(new Error())))
    );
    const { result } = renderHook(() => useThemeState('system'), {
      wrapper: IntlWrapper,
    });

    let saves: Promise<void>[] = [];
    await act(async () => {
      saves = [result.current.setTheme('dark')];
    });
    act(() => {
      saves.push(result.current.setTheme('light'));
      saves.push(result.current.setTheme('dark'));
    });
    await act(async () => {
      fail();
      await Promise.all(saves);
    });

    expect(result.current.theme).toBe('dark');
    expect(result.current.error).toBeNull();
  });
});
