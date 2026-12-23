// packages/ai-router/services/health.ts
import type { HealthCheckReport, HealthStatus } from "../types";
import { secureFetch } from "../../security";
import { completeChat, listModels, PROVIDERS, ProviderError, canonicalProvider } from "../../ai-core/index.js";

const STATUS_BY_CODE: Record<string, HealthStatus> = {
  MISSING_KEY: "missing_key",
  AUTH_FAILED: "invalid_key",
  QUOTA_EXCEEDED: "quota_exceeded",
  RATE_LIMITED: "rate_limited",
  MODEL_NOT_FOUND: "model_not_found",
};

/** Lists the key's models and asks for a one-word answer, so "connected" means it really works. */
export async function runHealthCheck(
  providerName: string,
  apiKey = "",
  baseUrl = "",
  model = ""
): Promise<HealthCheckReport> {
  const provider = canonicalProvider(providerName);
  const spec = PROVIDERS[provider];
  const report: HealthCheckReport = {
    provider,
    timestamp: new Date().toISOString(),
    healthy: false,
    status: "offline",
    latencyMs: 0,
    models: [],
  };

  if (!spec) return { ...report, status: "unsupported", error: `Unknown provider: ${providerName}` };
  if (spec.auth !== "none" && !apiKey.trim()) {
    return { ...report, status: "missing_key", error: `No API key is configured for ${spec.label}.` };
  }

  const fetchImpl = ((url: string, init?: RequestInit) =>
    secureFetch(url, { ...init, allowedProvider: provider, retries: 0, timeout: 20_000 })) as typeof fetch;

  try {
    report.models = await listModels({ provider, apiKey, baseUrl, fetchImpl, useCache: false }).catch((err: unknown) => {
      if (err instanceof ProviderError && err.code === "AUTH_FAILED") throw err;
      return [];
    });
    const startedAt = Date.now();
    const result = await completeChat({
      provider,
      apiKey,
      baseUrl,
      model,
      messages: [{ role: "user", content: "Reply with the single word: ready" }],
      temperature: 0,
      maxTokens: 512,
      timeoutMs: 20_000,
      fetchImpl,
    });
    return {
      ...report,
      healthy: true,
      status: "connected",
      latencyMs: Date.now() - startedAt,
      model: result.model,
      usage: result.usage ?? undefined,
    };
  } catch (err) {
    const code = err instanceof ProviderError ? err.code : "UNAVAILABLE";
    return {
      ...report,
      status: STATUS_BY_CODE[code] || "offline",
      error: err instanceof Error ? err.message : "The provider could not be reached.",
    };
  }
}
