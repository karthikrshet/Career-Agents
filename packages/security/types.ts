// packages/security/types.ts

export interface SecureFetchOptions extends RequestInit {
  /** Time allowed until response headers arrive, in milliseconds (default 30000). */
  timeout?: number;
  /** Retries after a network error or a 429/502/503/504 (default 2 for GET and HEAD, otherwise 0). */
  retries?: number;
  /** Base delay between retries in milliseconds (default 500). */
  retryDelay?: number;
  /** Restricts the request, and every redirect, to one provider's hosts. */
  allowedProvider?: string;
  /** Redirects to follow (default 3). */
  maxRedirects?: number;
  /** Response body limit in bytes (default 10 MB). */
  maxResponseSize?: number;
}
