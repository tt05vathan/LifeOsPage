import { useCallback, useState } from "react";

type AsyncFn<TArgs extends unknown[], TResult> = (...args: TArgs) => Promise<TResult>;

/**
 * Small helper for action-level loading states.
 * It prevents duplicate in-flight runs from the caller via a shared `loading` flag.
 */
export function useAsyncAction<TArgs extends unknown[], TResult>(asyncFn: AsyncFn<TArgs, TResult>) {
  const [loading, setLoading] = useState(false);

  const run = useCallback(
    async (...args: TArgs): Promise<TResult | undefined> => {
      if (loading) return undefined;
      setLoading(true);
      try {
        return await asyncFn(...args);
      } finally {
        setLoading(false);
      }
    },
    [asyncFn, loading]
  );

  return { loading, run };
}

