"use client";

import { useSyncExternalStore } from "react";
import { useStore } from "@/lib/store";

let started = false;

/** True once the data saved in this browser has been read. Until then pages show a skeleton. */
export function useReady(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const stop = useStore.persist.onFinishHydration(notify);
      if (!started) {
        started = true;
        void useStore.persist.rehydrate();
      }
      return stop;
    },
    () => useStore.persist.hasHydrated(),
    () => false
  );
}
