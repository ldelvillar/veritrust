import { expect, it, vi } from 'vitest';

import { queueAccountSave, SAVE_TIMEOUT_MS } from './accountSaves';

it('runs one save at a time, in order, even after one that fails', async () => {
  const log: string[] = [];
  let fail = () => {};

  const first = queueAccountSave(
    () =>
      new Promise((_, reject) => (fail = () => reject(new Error('offline'))))
  );
  const second = queueAccountSave(async () => log.push('second'));
  await Promise.resolve();
  expect(log).toEqual([]);

  fail();
  await expect(first).rejects.toThrow('offline');
  await second;
  expect(log).toEqual(['second']);
});

it('gives up on a save that never answers and goes on with the next', async () => {
  vi.useFakeTimers();
  try {
    const stalled = queueAccountSave(() => new Promise(() => {}));
    const outcome = expect(stalled).rejects.toThrow('no responde');
    const next = vi.fn(async () => {});
    const done = queueAccountSave(next);

    await vi.advanceTimersByTimeAsync(SAVE_TIMEOUT_MS);

    await outcome;
    await done;
    expect(next).toHaveBeenCalledOnce();
  } finally {
    vi.useRealTimers();
  }
});
