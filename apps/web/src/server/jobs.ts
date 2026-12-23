import "server-only";
import { secureFetch } from "../../../../packages/security";

/** The job readers with our guarded fetch: only the job boards' hosts can be reached. */
export const jobsFetch = ((url: string, init?: RequestInit) => secureFetch(url, { ...init, allowedProvider: "jobs", timeout: 15_000, maxResponseSize: 25 * 1024 * 1024 })) as typeof fetch;

const cache = new Map<string, { at: number; value: Promise<unknown> }>();
const MAX_ENTRIES = 100;

/** Remembers results for a few minutes, so repeated searches do not load the job boards. */
export function cached<T>(key: string, load: () => Promise<T>, maxAgeMs = 5 * 60_000): Promise<T> {
  const found = cache.get(key);
  if (found && Date.now() - found.at < maxAgeMs) return found.value as Promise<T>;
  const value = load();
  cache.delete(key);
  cache.set(key, { at: Date.now(), value });
  value.catch(() => cache.delete(key));
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value!);
  return value;
}
