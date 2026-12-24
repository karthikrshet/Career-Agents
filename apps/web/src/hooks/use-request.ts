"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Runs one request at a time, with its loading state and a message when it fails. */
export function useRequest() {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  const run = useCallback(async <T,>(label: string, work: (signal: AbortSignal) => Promise<T>): Promise<T | undefined> => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setBusy(label);
    setError("");
    try {
      return await work(current.signal);
    } catch (err) {
      if (!current.signal.aborted) setError(err instanceof Error ? err.message : "Something went wrong.");
      return undefined;
    } finally {
      if (controller.current === current) setBusy("");
    }
  }, []);

  return { busy, error, setError, run, cancel: () => controller.current?.abort() };
}
