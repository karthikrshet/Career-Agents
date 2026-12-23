// packages/ai-router/services/router.ts
// Tries providers in order until one answers. It never invents an answer: when every
// provider fails it throws GatewayError with the reason for each one.
import type { AIMessage, ExecutionStep, RouterMode, TokenUsage } from "../types";
import { secureFetch, safeLogger, LOCAL_PROVIDERS, localProvidersEnabled } from "../../security";
import { optimizeMessages, estimateTokens, type CompressionLevel } from "./token-optimizer";
import {
  completeChat,
  ProviderError,
  PROVIDERS,
  canonicalProvider,
  configuredProviders,
  envKeyFor,
} from "../../ai-core/index.js";

export interface RouterConfig {
  mode?: RouterMode;
  /** Providers to try first, in order. */
  providerOrder?: string[];
  /** Keys supplied by the user, tried in order for each provider. */
  keys?: Record<string, string[] | undefined>;
  /** Endpoints for Azure and local providers. Ignored for every other provider. */
  baseUrls?: Record<string, string | undefined>;
  modelNames?: Record<string, string | undefined>;
  temperature?: number;
  maxTokens?: number;
  /** Set to false to use only the first provider. */
  autoFallback?: boolean;
  /** Set to false to use only the user's own keys. */
  allowServerKeys?: boolean;
  compressionLevel?: CompressionLevel;
  timeoutMs?: number;
}

export interface CompletionResult {
  text: string;
  provider: string;
  model: string;
  requestedModel: string;
  usage: TokenUsage;
  tokensSaved: number;
  durationMs: number;
  chain: ExecutionStep[];
}

export class GatewayError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly chain: ExecutionStep[],
    public readonly retryAfterSeconds?: number
  ) {
    super(message);
    this.name = "GatewayError";
  }
}

// Which provider suits each mode, when the user has not chosen an order.
const MODE_ORDER: Record<RouterMode, string[]> = {
  auto: [],
  balanced: [],
  coding: ["anthropic", "openai"],
  reasoning: ["openai", "anthropic"],
  creative: ["anthropic", "openai"],
  vision: ["gemini", "openai"],
  "long-context": ["gemini", "anthropic"],
  fast: ["groq", "gemini"],
  cheap: ["groq", "gemini", "deepseek"],
};

interface Attempt {
  provider: string;
  apiKey: string;
  baseUrl: string;
  usesServerKey: boolean;
}

function userValue<T>(map: Record<string, T | undefined> | undefined, provider: string): T | undefined {
  if (!map) return undefined;
  const direct = map[provider];
  if (direct !== undefined) return direct;
  const alias = Object.keys(map).find((name) => canonicalProvider(name) === provider && map[name] !== undefined);
  return alias ? map[alias] : undefined;
}

/** Lists every provider and key worth trying, best first. */
export function planAttempts(config: RouterConfig): Attempt[] {
  const allowServerKeys = config.allowServerKeys !== false;
  const withUserKeys = Object.keys(config.keys || {}).filter((name) => config.keys?.[name]?.some((key) => key?.trim()));
  const requested = (config.providerOrder?.length ? config.providerOrder : MODE_ORDER[config.mode || "auto"]) || [];
  let order = [...requested, ...withUserKeys, ...(allowServerKeys ? configuredProviders() : [])].map(canonicalProvider);
  if (config.autoFallback === false && requested.length > 0) order = [canonicalProvider(requested[0])];

  const attempts: Attempt[] = [];
  for (const provider of new Set(order)) {
    const spec = PROVIDERS[provider];
    if (!spec) continue;

    if (LOCAL_PROVIDERS.has(provider)) {
      const operatorUrl = process.env[provider === "ollama" ? "OLLAMA_BASE_URL" : "LMSTUDIO_BASE_URL"] || "";
      const wanted = requested.map(canonicalProvider).includes(provider);
      if (wanted && localProvidersEnabled()) {
        attempts.push({ provider, apiKey: "", baseUrl: userValue(config.baseUrls, provider) || operatorUrl, usesServerKey: false });
      }
      continue;
    }

    const userKeys = (userValue(config.keys, provider) || []).map((key) => key?.trim()).filter(Boolean) as string[];
    for (const apiKey of new Set(userKeys)) {
      attempts.push({ provider, apiKey, baseUrl: userValue(config.baseUrls, provider) || "", usesServerKey: false });
    }
    const serverKey = allowServerKeys ? envKeyFor(provider) : "";
    if (serverKey && !userKeys.includes(serverKey)) {
      // The operator's key only ever goes to the operator's endpoint, never to one from the request.
      attempts.push({
        provider,
        apiKey: serverKey,
        baseUrl: provider === "azure" ? process.env.AZURE_OPENAI_ENDPOINT || "" : "",
        usesServerKey: true,
      });
    }
  }
  return attempts;
}

/** True when a request can be served, without calling any provider. */
export function canServe(config: RouterConfig): boolean {
  return planAttempts(config).length > 0;
}

export async function routeCompletion(
  messages: AIMessage[],
  config: RouterConfig,
  onChunk?: (chunk: string) => void,
  signal?: AbortSignal
): Promise<CompletionResult> {
  const startedAt = Date.now();
  const attempts = planAttempts(config);
  const chain: ExecutionStep[] = [];

  if (attempts.length === 0) {
    throw new GatewayError("No AI provider is configured. Add an API key in Settings.", "NO_PROVIDER", chain);
  }

  const optimized = optimizeMessages(messages, config.compressionLevel ?? "low");
  let retryAfterSeconds: number | undefined;

  for (const attempt of attempts) {
    const attemptStart = Date.now();
    let streamed = false;
    try {
      const result = await completeChat({
        provider: attempt.provider,
        apiKey: attempt.apiKey,
        baseUrl: attempt.baseUrl,
        model: userValue(config.modelNames, attempt.provider) || "",
        messages: optimized.optimizedMessages,
        temperature: config.temperature ?? 0.7,
        maxTokens: config.maxTokens ?? 4096,
        timeoutMs: config.timeoutMs ?? 60_000,
        signal,
        fetchImpl: ((url: string, init?: RequestInit) =>
          secureFetch(url, { ...init, allowedProvider: attempt.provider, retries: 0, timeout: 120_000 })) as typeof fetch,
        onChunk: onChunk
          ? (chunk: string) => {
              streamed = true;
              onChunk(chunk);
            }
          : undefined,
      });
      chain.push({ provider: result.provider, model: result.model, status: "success", latencyMs: Date.now() - attemptStart });
      return {
        text: result.text,
        provider: result.provider,
        model: result.model,
        requestedModel: result.requestedModel,
        usage: result.usage ?? {
          inputTokens: optimized.optimizedTokens,
          outputTokens: estimateTokens(result.text),
          estimated: true,
        },
        tokensSaved: optimized.tokensSaved,
        durationMs: Date.now() - startedAt,
        chain,
      };
    } catch (err) {
      if (signal?.aborted) throw err;
      const message = err instanceof Error ? err.message : "The provider failed.";
      const code = err instanceof ProviderError ? err.code : "UNAVAILABLE";
      if (err instanceof ProviderError && err.retryAfterSeconds) retryAfterSeconds = err.retryAfterSeconds;
      chain.push({
        provider: attempt.provider,
        model: userValue(config.modelNames, attempt.provider) || "default",
        status: "failed",
        latencyMs: Date.now() - attemptStart,
        code,
        error: message,
      });
      safeLogger.warn(`AI provider ${attempt.provider} failed (${code})`, err instanceof ProviderError ? err.detail || "" : message);
      // Part of an answer has already been shown, so another provider cannot take over cleanly.
      if (streamed) throw new GatewayError(`The answer was cut off. ${message}`, code, chain, retryAfterSeconds);
    }
  }

  const failures = chain.filter((step) => step.status === "failed");
  const message =
    failures.length === 1
      ? failures[0].error || "The AI provider failed."
      : `None of the ${failures.length} AI attempts worked. ${failures.map((step) => step.error).filter((v, i, all) => all.indexOf(v) === i).join(" ")}`;
  throw new GatewayError(message, failures[0]?.code || "UNAVAILABLE", chain, retryAfterSeconds);
}
