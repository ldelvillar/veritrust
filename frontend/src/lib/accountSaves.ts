// Past this a save counts as failed, so one stalled request never blocks the rest.
export const SAVE_TIMEOUT_MS = 15_000;

let saves: Promise<unknown> = Promise.resolve();

async function withTimeout(save: () => Promise<unknown>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stalled = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error('El guardado en la cuenta no responde.')),
      SAVE_TIMEOUT_MS
    );
  });
  try {
    await Promise.race([save(), stalled]);
  } finally {
    clearTimeout(timer);
  }
}

/** Run a save to the account once the earlier ones end, so it keeps the last choice whichever card or page made it. */
export function queueAccountSave(save: () => Promise<unknown>): Promise<void> {
  const result = saves.then(() => withTimeout(save));
  // A failed save is its caller's to report, and never stops the next one.
  saves = result.catch(() => {});
  return result;
}
