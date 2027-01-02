import { PROVIDERS as CATALOG } from "../../../../packages/ai-core/providers.js";

export interface Provider {
  id: string;
  label: string;
  local: boolean;
  needsUrl: boolean;
  keyUrl: string;
}

const KEY_PAGES: Record<string, string> = {
  groq: "https://console.groq.com/keys", gemini: "https://aistudio.google.com/apikey", openai: "https://platform.openai.com/api-keys", anthropic: "https://platform.claude.com/settings/keys", openrouter: "https://openrouter.ai/settings/keys",
  deepseek: "https://platform.deepseek.com/api_keys", mistral: "https://console.mistral.ai/api-keys", together: "https://api.together.ai/settings/api-keys", cohere: "https://dashboard.cohere.com/api-keys", xai: "https://console.x.ai", perplexity: "https://www.perplexity.ai/settings/api", fireworks: "https://fireworks.ai/account/api-keys", ai21: "https://studio.ai21.com/account/api-key", aiapi_network: "https://aiapi.network/keys",
};

export const PROVIDERS: Provider[] = Object.entries(CATALOG as Record<string, { label: string; local?: boolean; auth: string }>).map(([id, item]) => ({ id, label: item.label, local: Boolean(item.local), needsUrl: item.auth === "azure" || Boolean(item.local), keyUrl: KEY_PAGES[id] ?? "" }));
