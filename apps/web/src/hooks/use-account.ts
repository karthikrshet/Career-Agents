"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { api } from "@/lib/api";
import { toApplication, useStore } from "@/lib/store";

interface AccountState {
  loaded: boolean;
  config: { accounts: boolean; providers: { id: string; name: string }[]; passwordReset: boolean };
  user: { id: string; name: string; email: string; image: string | null } | null;
  syncError: string;
  load: () => Promise<void>;
}

const NO_ACCOUNTS = { accounts: false, providers: [], passwordReset: false };

export const useAccount = create<AccountState>((set) => ({
  loaded: false,
  config: NO_ACCOUNTS,
  user: null,
  syncError: "",
  load: async () => {
    try {
      const config = await api<AccountState["config"]>("/api/auth/config");
      const session = config.accounts ? await api<{ user?: AccountState["user"] }>("/api/auth/session") : {};
      set({ loaded: true, config, user: session?.user ?? null });
    } catch {
      set({ loaded: true, config: NO_ACCOUNTS, user: null });
    }
  },
}));

// True while a sync writes its result, which must not start another one.
let applying = false;

/** Keeps applications in this browser and in the account the same. The newer change wins. */
export async function syncApplications(): Promise<void> {
  if (!useAccount.getState().user) return;
  try {
    const { applications: local, deletedApplications, setApplications } = useStore.getState();
    for (const id of deletedApplications) await api(`/api/jobs/applications/${id}`, { method: "DELETE" }).catch((err) => { if (err.status !== 404) throw err; });
    const remote = (await api<Record<string, unknown>[]>("/api/jobs/applications")).map(toApplication);
    const merged = new Map(remote.map((item) => [item.id, item]));
    for (const item of local) {
      const saved = merged.get(item.id);
      if (saved && Date.parse(saved.lastUpdated) >= Date.parse(item.lastUpdated)) continue;
      const { id, lastUpdated, appliedDate, ...fields } = item;
      const body = { ...fields, ...(appliedDate ? { appliedDate } : {}) };
      const stored = saved ? await api<Record<string, unknown>>(`/api/jobs/applications/${id}`, { method: "PATCH", body }) : await api<Record<string, unknown>>("/api/jobs/applications", { body: { id, ...body } });
      merged.delete(id);
      const application = toApplication(stored);
      merged.set(application.id, application);
    }
    // Something changed while the requests were running. Start again rather than overwrite it.
    if (useStore.getState().applications !== local) return syncApplications();
    applying = true;
    setApplications([...merged.values()].sort((a, b) => b.lastUpdated.localeCompare(a.lastUpdated)));
    applying = false;
    useAccount.setState({ syncError: "" });
  } catch (err) {
    useAccount.setState({ syncError: err instanceof Error ? err.message : "Could not sync." });
  }
}

/** Loads the account once and syncs after sign-in and after each change. */
export function useAccountSync(ready: boolean) {
  const { loaded, user, load } = useAccount();
  useEffect(() => {
    if (!loaded) void load();
  }, [loaded, load]);
  useEffect(() => {
    if (!ready || !user) return;
    void syncApplications();
    let timer: ReturnType<typeof setTimeout>;
    let last = useStore.getState().applications;
    const stop = useStore.subscribe((state) => {
      if (state.applications === last) return;
      last = state.applications;
      if (applying) return;
      clearTimeout(timer);
      timer = setTimeout(() => void syncApplications(), 1500);
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [ready, user]);
}
