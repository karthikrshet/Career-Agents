// packages/security/providers.ts
// Hosts the server may call. Everything here is fixed in code or set by the operator
// through environment variables; request input never adds a host.

export const PROVIDER_DOMAINS: Record<string, string[]> = {
  openai: ["api.openai.com"],
  anthropic: ["api.anthropic.com"],
  gemini: ["generativelanguage.googleapis.com"],
  groq: ["api.groq.com"],
  openrouter: ["openrouter.ai"],
  deepseek: ["api.deepseek.com"],
  together: ["api.together.xyz"],
  mistral: ["api.mistral.ai"],
  cohere: ["api.cohere.ai", "api.cohere.com"],
  fireworks: ["api.fireworks.ai"],
  perplexity: ["api.perplexity.ai"],
  xai: ["api.x.ai"],
  ai21: ["api.ai21.com"],
  aiapi_network: ["api.aiapi.network"],
  github: ["api.github.com", "github.com"],
  leetcode: ["leetcode.com"],
  search: ["html.duckduckgo.com"],
  jobs: [
    "remotive.com",
    "www.arbeitnow.com",
    "remoteok.com",
    "himalayas.app",
    "boards-api.greenhouse.io",
    "api.lever.co",
    "api.ashbyhq.com",
    "apply.workable.com",
    "api.smartrecruiters.com",
  ],
};

const ALIASES: Record<string, string> = { claude: "anthropic", grok: "xai" };

/** Providers that run on the operator's own machine and may use http://localhost. */
export const LOCAL_PROVIDERS = new Set(["ollama", "lmstudio"]);

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1", "host.docker.internal"]);

function hostFromEnv(name: string): string | null {
  const value = process.env[name];
  if (!value) return null;
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Local AI servers are reachable only in development or when the operator opts in.
 * On a hosted deployment "localhost" is the server itself, not the visitor's machine.
 */
export function localProvidersEnabled(): boolean {
  if (process.env.ALLOW_LOCAL_PROVIDERS) return process.env.ALLOW_LOCAL_PROVIDERS === "true";
  return process.env.NODE_ENV !== "production";
}

export function validateProviderHost(hostname: string, provider: string): boolean {
  const host = hostname.toLowerCase();
  const id = ALIASES[provider.toLowerCase()] || provider.toLowerCase();

  if (id === "azure") {
    return host.endsWith(".openai.azure.com") || host.endsWith(".services.ai.azure.com");
  }
  if (LOCAL_PROVIDERS.has(id)) {
    if (!localProvidersEnabled()) return false;
    const configured = hostFromEnv(id === "ollama" ? "OLLAMA_BASE_URL" : "LMSTUDIO_BASE_URL");
    return LOCAL_HOSTS.has(host) || (configured !== null && host === configured);
  }
  // Code runners are self-hosted, so their host comes from the operator's environment.
  if (id === "judge0") return host === hostFromEnv("JUDGE0_API_URL");
  if (id === "piston") return host === hostFromEnv("PISTON_API_URL");

  return PROVIDER_DOMAINS[id]?.includes(host) ?? false;
}

/** Runners an operator hosts privately may live on plain HTTP or a private address. */
export function isOperatorHost(provider?: string): boolean {
  return provider === "judge0" || provider === "piston" || (!!provider && LOCAL_PROVIDERS.has(provider));
}
