import { useAuth } from '@clerk/nextjs';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useApiQuery } from '@/hooks/useApiQuery';

import { refreshHistoryLists } from '@/lib/historyCache';
import { refreshPlan } from '@/lib/planCache';
import { PENDING_HISTORY_PATH } from '@/lib/historyQuery';
import type { paths } from '@/types/api';

type PendingSummary =
  paths['/history/pending']['get']['responses']['200']['content']['application/json'];

// Watch the user's 'pending' analyses, so the menu's lists follow them.
export function usePendingAnalyses() {
  const { isSignedIn } = useAuth();
  const pathname = usePathname();
  const [hasPending, setHasPending] = useState(false);
  // Last summary received, null until the first response so mounting does not refresh.
  const lastSummary = useRef<PendingSummary | null>(null);

  // Refresh the lists if the summary changes.
  const trackTransition = useCallback((latest: PendingSummary) => {
    setHasPending(latest.count > 0);
    const before = lastSummary.current;
    lastSummary.current = latest;
    // An Analysis started or finished, so the open lists and the Usage reflect it in the same poll.
    if (
      before &&
      (before.count !== latest.count ||
        before.newest_analysis_id !== latest.newest_analysis_id)
    ) {
      void refreshHistoryLists();
      void refreshPlan();
    }
  }, []);

  // The identity changes with hasPending, forcing SWR to rearm the poll at the new cadence.
  const refreshInterval = useCallback(
    () => (hasPending ? 10_000 : 60_000),
    [hasPending]
  );

  const { data, refetch } = useApiQuery<PendingSummary>(
    isSignedIn ? PENDING_HISTORY_PATH : null,
    {
      refreshInterval,
      onSuccess: trackTransition,
    }
  );

  // Refresh on navigation, so a just submitted Analysis appears without waiting for the poll.
  useEffect(() => {
    void refetch();
  }, [pathname, refetch]);

  return {
    // A poll failure leaves data null and the pending markers simply do not show.
    pendingCount: data?.count ?? 0,
    newestPendingId: data?.newest_analysis_id ?? null,
  };
}
