import { useSyncExternalStore } from 'react';

// The server cannot know the viewer's zone, so it and the hydration render use this one and the browser then switches to its own.
const SERVER_TIME_ZONE = 'Europe/Madrid';

const subscribe = () => () => {};

function browserTimeZone(): string {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  try {
    // A browser that can't tell its zone reports «Etc/Unknown», which it then refuses to format with.
    new Intl.DateTimeFormat(undefined, { timeZone });
    return timeZone;
  } catch {
    return SERVER_TIME_ZONE;
  }
}

/** The time zone to show dates in, which React swaps after hydration without a mismatch. */
export function useViewerTimeZone(): string {
  return useSyncExternalStore(
    subscribe,
    browserTimeZone,
    () => SERVER_TIME_ZONE
  );
}
