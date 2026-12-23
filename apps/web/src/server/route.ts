/** Every API route goes through `route()`: limits, validation, sign-in and safe errors in one place. */
import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { SecurityError, safeLogger, takeToken } from "../../../../packages/security";
import { GatewayError } from "../../../../packages/ai-router/services/router";
import { ProviderError } from "../../../../packages/ai-core/index.js";
import { currentUser, tokenUser, type SessionUser } from "./auth";
import { siteUrl } from "./config";

/** A problem the person can act on. Its message is shown as it is. */
export class ApiError extends Error {
  constructor(public readonly status: number, message: string, public readonly code = "ERROR", public readonly headers: Record<string, string> = {}) {
    super(message);
  }
}

/** Identifies the caller for rate limits. Forwarded headers count only behind a proxy that sets them. */
export function clientKey(request: Request): { key: string; shared: boolean } {
  const headers = request.headers;
  const address = process.env.VERCEL
    ? headers.get("x-vercel-forwarded-for") || headers.get("x-real-ip")
    : process.env.TRUST_PROXY === "true" ? headers.get("x-real-ip") || headers.get("x-forwarded-for")?.split(",").at(-1) : null;
  return address ? { key: address.trim(), shared: false } : { key: "everyone", shared: true };
}

export function enforceLimit(request: Request, name: string, limit: number, windowMs = 60_000) {
  const { key, shared } = clientKey(request);
  // Without a client address all callers share one bucket, so it has to be larger.
  const result = takeToken(`${name}:${key}`, shared ? limit * 20 : limit, windowMs);
  if (!result.allowed) throw new ApiError(429, `Too many requests. Try again in ${result.retryAfterSeconds} seconds.`, "RATE_LIMITED", { "Retry-After": String(result.retryAfterSeconds) });
}

async function readBody(request: Request, maxBytes: number): Promise<Uint8Array<ArrayBuffer>> {
  if (Number(request.headers.get("content-length") || 0) > maxBytes) throw new ApiError(413, "The request is too large.", "TOO_LARGE");
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > maxBytes) {
      await reader.cancel();
      throw new ApiError(413, "The request is too large.", "TOO_LARGE");
    }
    chunks.push(value);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.length;
  }
  return body;
}

/** Cookies are sent by the browser on its own, so changes need proof that our page made the request. */
function checkOrigin(request: Request) {
  if (["GET", "HEAD"].includes(request.method)) return;
  const origin = request.headers.get("origin");
  if (request.headers.get("sec-fetch-site") === "same-origin") return;
  if (!origin) throw new ApiError(403, "The request has no origin.", "BAD_ORIGIN");
  const allowed = [new URL(siteUrl()).origin, new URL(request.url).origin, `https://${request.headers.get("host")}`, ...(process.env.NODE_ENV === "production" ? [] : [`http://${request.headers.get("host")}`])];
  if (!allowed.includes(origin)) throw new ApiError(403, "The request came from another site.", "BAD_ORIGIN");
}

export interface Context<Body, Query, Params, User> {
  request: Request;
  body: Body;
  query: Query;
  params: Params;
  user: User;
  signal: AbortSignal;
}

interface Options<B extends z.ZodType, Q extends z.ZodType, U extends "none" | "optional" | "session" | "token"> {
  /** Name and requests per minute. */
  limit?: [name: string, perMinute: number];
  body?: B;
  /** Reads the body as bytes instead of JSON, for uploads. */
  maxBytes?: number;
  query?: Q;
  /** "token" also accepts an extension token. */
  auth?: U;
}

const EXTENSION_ORIGIN = /^(chrome|moz|safari-web)-extension:\/\/[\w-]+$/;

/** Extensions authenticate with a token and never send cookies, so credentials stay off. */
export function extensionCors(request: Request): Record<string, string> {
  const origin = request.headers.get("origin") || "";
  if (!EXTENSION_ORIGIN.test(origin)) return {};
  return { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS", "Access-Control-Max-Age": "600", Vary: "Origin" };
}

export const preflight = (request: Request) => new Response(null, { status: 204, headers: extensionCors(request) });

function errorResponse(err: unknown, name: string): NextResponse {
  const reply = (status: number, message: string, code: string, headers?: Record<string, string>) => NextResponse.json({ error: message, code }, { status, headers });
  if (err instanceof ApiError) return reply(err.status, err.message, err.code, err.headers);
  if (err instanceof z.ZodError) {
    const issue = err.issues[0];
    return reply(400, `${issue.path.length ? `${issue.path.join(".")}: ` : ""}${issue.message}`, "INVALID_INPUT");
  }
  if (err instanceof GatewayError) {
    const status = err.code === "NO_PROVIDER" ? 503 : err.code === "RATE_LIMITED" ? 429 : err.code === "AUTH_FAILED" ? 400 : 502;
    return reply(status, err.message, err.code, err.retryAfterSeconds ? { "Retry-After": String(err.retryAfterSeconds) } : undefined);
  }
  if (err instanceof ProviderError) return reply(502, err.message, err.code);
  if (err instanceof SecurityError) return reply(400, err.message, "BLOCKED");
  const database = (err as { code?: string })?.code;
  if (database === "P2002") return reply(409, "This is already saved.", "CONFLICT");
  if (database === "P2025") return reply(404, "It does not exist any more.", "NOT_FOUND");
  if ((err as Error)?.name === "AbortError") return reply(499, "The request was cancelled.", "CANCELLED");
  safeLogger.error(`${name} failed`, err instanceof Error ? err.stack || err.message : String(err));
  return reply(500, "Something went wrong on our side. Try again.", "INTERNAL");
}

type UserFor<U> = U extends "session" | "token" ? SessionUser : SessionUser | null;

export function route<B extends z.ZodType = z.ZodUndefined, Q extends z.ZodType = z.ZodUndefined, U extends "none" | "optional" | "session" | "token" = "none", P = Record<string, string>>(
  options: Options<B, Q, U>,
  handler: (context: Context<B extends z.ZodUndefined ? Uint8Array<ArrayBuffer> : z.output<B>, z.output<Q>, P, UserFor<U>>) => Promise<unknown> | unknown
) {
  return async (request: Request, segment: { params: Promise<unknown> }): Promise<Response> => {
    const cors = options.auth === "token" ? extensionCors(request) : {};
    let response: Response;
    try {
      const [name, perMinute] = options.limit ?? ["api", 120];
      enforceLimit(request, name, perMinute);

      let user: SessionUser | null = null;
      if (options.auth === "token") user = await tokenUser(request);
      if (!user && options.auth && options.auth !== "none") {
        checkOrigin(request);
        user = await currentUser();
      }
      if (!user && (options.auth === "session" || options.auth === "token")) throw new ApiError(401, "Sign in first.", "SIGNED_OUT");

      const query = options.query ? options.query.parse(Object.fromEntries(new URL(request.url).searchParams)) : undefined;
      let body: unknown;
      if (options.body || options.maxBytes) {
        const bytes = await readBody(request, options.maxBytes ?? 1024 * 1024);
        if (options.body) {
          let data: unknown;
          try {
            data = bytes.length ? JSON.parse(new TextDecoder().decode(bytes)) : {};
          } catch {
            throw new ApiError(400, "The request body is not valid JSON.", "INVALID_INPUT");
          }
          body = options.body.parse(data);
        } else body = bytes;
      }
      const result = await handler({ request, body: body as never, query: query as never, params: (await segment.params) as P, user: user as UserFor<U>, signal: request.signal });
      response = result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (err) {
      response = errorResponse(err, `${request.method} ${new URL(request.url).pathname}`);
    }
    for (const [key, value] of Object.entries(cors)) response.headers.set(key, value);
    if (!response.headers.has("Cache-Control")) response.headers.set("Cache-Control", "no-store");
    return response;
  };
}
