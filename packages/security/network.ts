// packages/security/network.ts
import https from "node:https";
import { Readable } from "node:stream";
import { publicOnlyLookup, validateExternalUrl } from "./url-validator";
import { NetworkError, ValidationError } from "./errors";
import type { SecureFetchOptions } from "./types";

const CREDENTIAL_HEADERS = ["authorization", "api-key", "x-api-key", "x-auth-token", "x-rapidapi-key", "cookie"];
const REDIRECT_STATUS = new Set([301, 302, 303, 307, 308]);
const RETRY_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;

/** Stops reading a body once it passes the limit, whatever Content-Length claimed. */
function limitBody(res: Response, maxBytes: number): Response {
  const declared = Number(res.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    void res.body?.cancel();
    throw new ValidationError(`The response is larger than the ${maxBytes} byte limit.`);
  }
  if (!res.body) return res;

  let received = 0;
  const limiter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      received += chunk.byteLength;
      if (received > maxBytes) controller.error(new ValidationError(`The response is larger than the ${maxBytes} byte limit.`));
      else controller.enqueue(chunk);
    },
  });
  return new Response(res.body.pipeThrough(limiter), { status: res.status, statusText: res.statusText, headers: res.headers });
}

/** GET for visitor-supplied URLs: the socket only connects to addresses that passed the public check. */
function fetchPublicUrl(url: URL, headers: Headers, signal: AbortSignal): Promise<Response> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      { method: "GET", headers: Object.fromEntries(headers), lookup: publicOnlyLookup as never, signal },
      (res) => {
        const responseHeaders = new Headers();
        for (const [name, value] of Object.entries(res.headers)) {
          if (Array.isArray(value)) value.forEach((v) => responseHeaders.append(name, v));
          else if (value !== undefined) responseHeaders.set(name, value);
        }
        const status = res.statusCode || 502;
        const bodyless = status === 204 || status === 304;
        if (bodyless) res.resume();
        resolve(
          new Response(bodyless ? null : (Readable.toWeb(res) as ReadableStream<Uint8Array>), {
            status,
            statusText: res.statusMessage,
            headers: responseHeaders,
          })
        );
      }
    );
    req.on("error", reject);
    req.end();
  });
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * fetch() with SSRF protection: hosts are checked on every hop, bodies are size-limited,
 * and credentials are dropped when a redirect leaves the original host.
 */
export async function secureFetch(urlStr: string, options: SecureFetchOptions = {}): Promise<Response> {
  const {
    timeout = 30_000,
    retryDelay = 500,
    maxRedirects = 3,
    maxResponseSize = DEFAULT_MAX_BYTES,
    allowedProvider,
    retries,
    signal: callerSignal,
    ...init
  } = options;

  let method = (init.method || "GET").toUpperCase();
  const maxRetries = retries ?? (method === "GET" || method === "HEAD" ? 2 : 0);
  if (!allowedProvider && method !== "GET") {
    throw new ValidationError("Requests to arbitrary hosts must use GET.");
  }

  let url = validateExternalUrl(urlStr, allowedProvider);
  let body = init.body;
  const headers = new Headers(init.headers);
  let redirects = 0;
  let attempt = 0;

  while (true) {
    const controller = new AbortController();
    const abortFromCaller = () => controller.abort(callerSignal?.reason);
    if (callerSignal?.aborted) abortFromCaller();
    else callerSignal?.addEventListener("abort", abortFromCaller, { once: true });
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeout);

    let res: Response;
    try {
      res = allowedProvider
        ? await fetch(url, { ...init, method, body, headers, redirect: "manual", signal: controller.signal, cache: "no-store" })
        : await fetchPublicUrl(url, headers, controller.signal);
    } catch (err) {
      callerSignal?.removeEventListener("abort", abortFromCaller);
      if (err instanceof ValidationError) throw err;
      if (callerSignal?.aborted) throw err;
      if (attempt < maxRetries) {
        attempt++;
        await wait(retryDelay * attempt);
        continue;
      }
      if (timedOut) throw new NetworkError(`${url.hostname} did not respond within ${timeout} ms.`, 408);
      throw new NetworkError(`Could not reach ${url.hostname}.`);
    } finally {
      clearTimeout(timer);
    }

    const location = res.headers.get("location");
    if (REDIRECT_STATUS.has(res.status) && location) {
      void res.body?.cancel();
      if (++redirects > maxRedirects) throw new ValidationError(`More than ${maxRedirects} redirects.`);
      const next = validateExternalUrl(new URL(location, url).toString(), allowedProvider);
      if (next.host !== url.host) CREDENTIAL_HEADERS.forEach((name) => headers.delete(name));
      if (res.status === 303 || ((res.status === 301 || res.status === 302) && method === "POST")) {
        method = "GET";
        body = undefined;
        headers.delete("content-type");
      }
      url = next;
      attempt = 0;
      continue;
    }

    if (RETRY_STATUS.has(res.status) && attempt < maxRetries) {
      void res.body?.cancel();
      attempt++;
      await wait(retryDelay * attempt);
      continue;
    }

    return limitBody(res, maxResponseSize);
  }
}
