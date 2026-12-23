// packages/ai/provider.ts
import type { AIProviderId } from "../ai-router/types";

export type AIProviderName = AIProviderId;

export interface AIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AIProviderConfig {
  provider: AIProviderName;
  apiKey?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  baseUrl?: string;
}

export interface AICompletionOptions {
  messages: AIMessage[];
  config: AIProviderConfig;
  signal?: AbortSignal;
  onChunk?: (chunk: string) => void;
}
