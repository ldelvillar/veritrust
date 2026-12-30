let saves: Promise<unknown> = Promise.resolve();

/** Run a save to the account once the earlier ones end, so it keeps the last choice whichever card or page made it. */
export function queueAccountSave(save: () => Promise<unknown>): Promise<void> {
  const result = saves.then(async () => void (await save()));
  // A failed save is its caller's to report, and never stops the next one.
  saves = result.catch(() => {});
  return result;
}
