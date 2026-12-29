import { useCallback, useState } from 'react';

import { useErrorMessage } from '@/hooks/useErrorMessage';
import { refreshPlanOnPlanError } from '@/lib/planCache';

// State and error translation shared by every API mutation.
export function useApiMutation() {
  const errorMessage = useErrorMessage();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Return the response, or null if the request failed and the message is in `error`.
  const mutate = useCallback(
    async <TResponse>(
      request: () => Promise<TResponse>
    ): Promise<TResponse | null> => {
      setError(null);
      setIsPending(true);
      try {
        return await request();
      } catch (err) {
        refreshPlanOnPlanError(err);
        setError(errorMessage(err));
        return null;
      } finally {
        setIsPending(false);
      }
    },
    [errorMessage]
  );

  return { mutate, isPending, error, setError };
}
