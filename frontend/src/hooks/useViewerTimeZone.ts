import { useSyncExternalStore } from 'react';

// The server cannot know the viewer's zone, so it and the hydration render use this one and the browser then switches to its own.
const SERVER_TIME_ZONE = 'Europe/Madrid';

const subscribe = () => () => {};

/** The time zone to show dates in, which React swaps after hydration without a mismatch. */
export function useViewerTimeZone(): string {
  return useSyncExternalStore(
    subscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => SERVER_TIME_ZONE
  );
}
