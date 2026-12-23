// packages/ai/router.ts
import type { AICompletionOptions } from "./provider";
import { routeCompletion, type CompletionResult } from "../ai-router/services/router";

/** One completion with one provider, falling back to other providers the operator configured. */
export async function generate({ messages, config, signal, onChunk }: AICompletionOptions): Promise<CompletionResult> {
  return routeCompletion(
    messages,
    {
      providerOrder: [config.provider],
      keys: config.apiKey ? { [config.provider]: [config.apiKey] } : {},
      baseUrls: config.baseUrl ? { [config.provider]: config.baseUrl } : {},
      modelNames: config.model ? { [config.provider]: config.model } : {},
      temperature: config.temperature,
      maxTokens: config.maxTokens,
    },
    onChunk,
    signal
  );
}
