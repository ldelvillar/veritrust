import { useAuth } from '@clerk/nextjs';
import { useApiQuery } from '@/hooks/useApiQuery';
import {
  PINNED_HISTORY_PATH,
  RECENT_HISTORY_PATH,
  type HistoryItem,
  type HistoryPayload,
} from '@/lib/historyQuery';

// Undefined until the first answer, so the menu does not flash an empty list.
function useMenuList(path: string): HistoryItem[] | undefined {
  const { isSignedIn } = useAuth();
  const { data } = useApiQuery<HistoryPayload>(isSignedIn ? path : null);
  return data?.items;
}

// Latest unpinned analyses for the menu, not polled but refreshed by deletions and indicator changes.
export function useRecentAnalyses(): HistoryItem[] | undefined {
  return useMenuList(RECENT_HISTORY_PATH);
}

// Pinned analyses for the menu, refreshed like the recent ones.
export function usePinnedAnalyses(): HistoryItem[] | undefined {
  return useMenuList(PINNED_HISTORY_PATH);
}
