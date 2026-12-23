// packages/ai-router/types/index.ts

export type AIProviderId =
  | "openai"
  | "anthropic"
  | "claude"
  | "gemini"
  | "groq"
  | "openrouter"
  | "together"
  | "deepseek"
  | "mistral"
  | "cohere"
  | "azure"
  | "ollama"
  | "lmstudio"
  | "xai"
  | "grok"
  | "fireworks"
  | "perplexity"
  | "ai21";

export interface AIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  /** True when the provider reported no usage and the numbers are estimates. */
  estimated?: boolean;
}

export interface ExecutionStep {
  provider: string;
  model: string;
  status: "success" | "failed";
  latencyMs: number;
  code?: string;
  error?: string;
}

export type RouterMode =
  | "auto"
  | "coding"
  | "reasoning"
  | "vision"
  | "fast"
  | "cheap"
  | "long-context"
  | "balanced"
  | "creative";

export interface ProviderCapabilities {
  supportsStreaming: boolean;
  supportsVision: boolean;
  supportsImages: boolean;
  supportsAudio: boolean;
  supportsToolCalling: boolean;
  supportsJSON: boolean;
  supportsReasoning: boolean;
  supportsLongContext: boolean;
  supportsEmbeddings: boolean;
  supportsFunctionCalling: boolean;
  supportsFiles: boolean;
  supportsPDF: boolean;
  supportsCode: boolean;
  supportsMarkdown: boolean;
  supportsMermaid: boolean;
  supportsArtifacts: boolean;
}

export interface ProviderRegistryEntry {
  id: AIProviderId;
  displayName: string;
  logo: string;
  website: string;
  documentation: string;
  pricingUrl: string;
  capabilities: ProviderCapabilities;
  maxContext: number; // in tokens
  pricing: {
    inputPerMillion: number; // in USD
    outputPerMillion: number; // in USD
  };
  apiEndpoint: string;
  authType: "apiKey" | "bearer" | "custom" | "none";
}

export type HealthStatus =
  | "connected"
  | "missing_key"
  | "invalid_key"
  | "quota_exceeded"
  | "rate_limited"
  | "model_not_found"
  | "unsupported"
  | "offline";

export interface HealthCheckReport {
  provider: string;
  timestamp: string;
  healthy: boolean;
  status: HealthStatus;
  latencyMs: number;
  model?: string;
  models: string[];
  error?: string;
  usage?: TokenUsage;
}

/** One gateway call, recorded in the browser that made it. */
export interface RouterLog {
  id: string;
  timestamp: string;
  source: string;
  status: "completed" | "failed";
  provider?: string;
  model?: string;
  inputTokens: number;
  outputTokens: number;
  tokensSaved: number;
  durationMs: number;
  chain: ExecutionStep[];
}
