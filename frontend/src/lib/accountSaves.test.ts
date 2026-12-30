import { expect, it } from 'vitest';

import { queueAccountSave } from './accountSaves';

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
