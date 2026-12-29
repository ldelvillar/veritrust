import 'server-only';

import { currentUser } from '@clerk/nextjs/server';
import { cache } from 'react';

// One Clerk call per render, since the language and the theme are both read from the account.
export const fetchAccountPreferences = cache(
  async (): Promise<UserUnsafeMetadata | undefined> =>
    (await currentUser())?.unsafeMetadata
);
