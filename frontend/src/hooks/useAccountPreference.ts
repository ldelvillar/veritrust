import { useUser } from '@clerk/nextjs';
import { useRef, useState } from 'react';

interface AccountPreference<T> {
  // Shown at once, until the account holds it or its save fails.
  chosen: T | null;
  save: (value: T) => Promise<void>;
  failed: boolean;
}

/** Save a preference in the account's Clerk metadata, which keeps the keys `toMetadata` leaves out. */
export function useAccountPreference<T>(
  toMetadata: (value: T) => UserUnsafeMetadata
): AccountPreference<T> {
  const { user } = useUser();
  const [chosen, setChosen] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const lastChoice = useRef(0);
  const saves = useRef(Promise.resolve());

  const save = (value: T) => {
    if (!user) return Promise.resolve();
    setFailed(false);
    setChosen(value);
    const choice = ++lastChoice.current;
    // One save at a time, so the account ends with the last choice.
    saves.current = saves.current.then(async () => {
      if (lastChoice.current !== choice) return;
      try {
        await user.updateMetadata({ unsafeMetadata: toMetadata(value) });
      } catch {
        if (lastChoice.current === choice) setFailed(true);
      }
      if (lastChoice.current === choice) setChosen(null);
    });
    return saves.current;
  };

  return { chosen, save, failed };
}
