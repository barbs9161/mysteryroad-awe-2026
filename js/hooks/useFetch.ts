import { useEffect, useState } from "react";

export type Fetcher<T> = (signal: AbortSignal) => Promise<T>;

export type FetchState<T> = {
  data: T | null;
  isLoading: boolean;
  error: string | null;
  isEmpty: boolean;
};

export function useFetch<T>(fetcher: Fetcher<T>): FetchState<T> {
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);
    setData(null);

    void Promise.resolve()
      .then(() => fetcher(controller.signal))
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result);
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            cause instanceof Error ? cause.message : "The request failed.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [fetcher]);

  return {
    data,
    isLoading,
    error,
    isEmpty: Array.isArray(data) && data.length === 0,
  };
}
