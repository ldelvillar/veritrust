import { useUser } from '@clerk/nextjs';
import { useRef, useState } from 'react';

import { queueAccountSave } from '@/lib/accountSaves';

interface AccountPreference<T> {
  // Shown at once, until the account holds it or its save fails.
  chosen: T | null;
  save: (value: T) => Promise<void>;
  failed: boolean;
  dismissFailure: () => void;
}

/** Save a preference in the account's Clerk metadata, which keeps the keys `toMetadata` leaves out. */
export function useAccountPreference<T>(
  toMetadata: (value: T) => UserUnsafeMetadata
): AccountPreference<T> {
  const { user } = useUser();
  const [chosen, setChosen] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const lastChoice = useRef(0);

  const save = (value: T) => {
    if (!user) return Promise.resolve();
    setFailed(false);
    setChosen(value);
    const choice = ++lastChoice.current;
    return queueAccountSave(async () => {
      if (lastChoice.current !== choice) return;
      try {
        await user.updateMetadata({ unsafeMetadata: toMetadata(value) });
      } catch {
        if (lastChoice.current === choice) setFailed(true);
      }
      if (lastChoice.current === choice) setChosen(null);
    });
  };

  return { chosen, save, failed, dismissFailure: () => setFailed(false) };
}
