/**
 * Provider catalog shared by the CLI, the MCP server and the web gateway.
 *
 * Model names change often, so nothing here pins a single model for long: `prefer`
 * ranks what to pick from the provider's live model list, and `fallback` is only used
 * when that list cannot be read. Set <PROVIDER>_MODEL (for example GROQ_MODEL) to
 * override the default for one provider.
 */

/**
 * @typedef {Object} ProviderSpec
 * @property {string} label
 * @property {string} baseUrl
 * @property {'bearer'|'anthropic'|'azure'|'none'} auth
 * @property {string[]} env               Environment variables that may hold the key.
 * @property {(string|RegExp)[]} prefer   Ranked default models.
 * @property {string} fallback
 * @property {boolean} [listsModels]      False when the provider has no /models endpoint.
 * @property {boolean} [local]            Runs on the user's own machine.
 */

/** @type {Record<string, ProviderSpec>} */
export const PROVIDERS = {
  groq: {
    label: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    auth: 'bearer',
    env: ['GROQ_API_KEY'],
    prefer: ['openai/gpt-oss-120b', /^openai\/gpt-oss-/, /^qwen\/qwen/, /^llama-3\.3-70b/, /^llama/],
    fallback: 'openai/gpt-oss-120b'
  },
  gemini: {
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    auth: 'bearer',
    env: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'],
    prefer: [/^gemini-\d+(\.\d+)?-flash$/, /^gemini-\d+(\.\d+)?-flash-lite$/, /^gemini-\d+(\.\d+)?-pro$/],
    fallback: 'gemini-3.8-flash'
  },
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    auth: 'bearer',
    env: ['OPENAI_API_KEY'],
    prefer: [/^gpt-\d+(\.\d+)?-luna$/, /^gpt-\d+(\.\d+)?-mini$/, /^gpt-\d+(\.\d+)?$/],
    fallback: 'gpt-6-luna'
  },
  anthropic: {
    label: 'Anthropic Claude',
    baseUrl: 'https://api.anthropic.com/v1',
    auth: 'anthropic',
    env: ['ANTHROPIC_API_KEY', 'CLAUDE_API_KEY'],
    prefer: [/^claude-sonnet-[\d-]+$/, /^claude-haiku-[\d-]+$/, /^claude-opus-[\d-]+$/],
    fallback: 'claude-sonnet-5-6'
  },
  openrouter: {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    auth: 'bearer',
    env: ['OPENROUTER_API_KEY'],
    prefer: ['openrouter/auto'],
    fallback: 'openrouter/auto'
  },
  deepseek: {
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    auth: 'bearer',
    env: ['DEEPSEEK_API_KEY'],
    prefer: ['deepseek-chat', /^deepseek-v/, /^deepseek-/],
    fallback: 'deepseek-chat'
  },
  mistral: {
    label: 'Mistral AI',
    baseUrl: 'https://api.mistral.ai/v1',
    auth: 'bearer',
    env: ['MISTRAL_API_KEY'],
    prefer: ['mistral-medium-latest', 'mistral-large-latest', 'mistral-small-latest', /^mistral-/],
    fallback: 'mistral-medium-latest'
  },
  cohere: {
    label: 'Cohere',
    baseUrl: 'https://api.cohere.ai/compatibility/v1',
    auth: 'bearer',
    env: ['COHERE_API_KEY'],
    prefer: [/^command-a/, /^command-r-plus/, /^command/],
    fallback: 'command-a-03-2025'
  },
  together: {
    label: 'Together AI',
    baseUrl: 'https://api.together.xyz/v1',
    auth: 'bearer',
    env: ['TOGETHER_API_KEY'],
    prefer: ['openai/gpt-oss-120b', /^openai\/gpt-oss/, /^meta-llama\/.*Instruct/, /^Qwen\//],
    fallback: 'openai/gpt-oss-120b'
  },
  xai: {
    label: 'xAI Grok',
    baseUrl: 'https://api.x.ai/v1',
    auth: 'bearer',
    env: ['XAI_API_KEY', 'GROK_API_KEY'],
    prefer: [/^grok-\d+(\.\d+)?$/, /^grok-\d+(\.\d+)?-fast/, /^grok-\d/],
    fallback: 'grok-4'
  },
  fireworks: {
    label: 'Fireworks AI',
    baseUrl: 'https://api.fireworks.ai/inference/v1',
    auth: 'bearer',
    env: ['FIREWORKS_API_KEY'],
    prefer: [/gpt-oss-120b$/, /gpt-oss/, /llama.*instruct/],
    fallback: 'accounts/fireworks/models/gpt-oss-120b'
  },
  perplexity: {
    label: 'Perplexity',
    baseUrl: 'https://api.perplexity.ai',
    auth: 'bearer',
    env: ['PERPLEXITY_API_KEY'],
    prefer: [],
    fallback: 'sonar',
    listsModels: false
  },
  ai21: {
    label: 'AI21 Labs',
    baseUrl: 'https://api.ai21.com/studio/v1',
    auth: 'bearer',
    env: ['AI21_API_KEY'],
    prefer: [],
    fallback: 'jamba-large',
    listsModels: false
  },
  azure: {
    label: 'Azure OpenAI',
    baseUrl: '',
    auth: 'azure',
    env: ['AZURE_OPENAI_API_KEY'],
    prefer: [],
    fallback: '',
    listsModels: false
  },
  aiapi_network: {
    label: 'AI API (aiapi.network)',
    baseUrl: 'https://api.aiapi.network/v1',
    auth: 'bearer',
    env: ['AIAPI_NETWORK_API_KEY'],
    prefer: ['gpt-6.1-terra', 'glm-5.3-flash'],
    fallback: 'gpt-6.1-terra'
  },
  ollama: {
    label: 'Ollama (local)',
    baseUrl: 'http://localhost:11434/v1',
    auth: 'none',
    env: [],
    prefer: [/^gpt-oss/, /^qwen/, /^llama/, /./],
    fallback: 'llama3.3',
    local: true
  },
  lmstudio: {
    label: 'LM Studio (local)',
    baseUrl: 'http://localhost:1234/v1',
    auth: 'none',
    env: [],
    prefer: [/./],
    fallback: 'local-model',
    local: true
  }
};

const ALIASES = { claude: 'anthropic', grok: 'xai', google: 'gemini' };

/** Order used when nothing else decides which provider to try first. */
export const DEFAULT_PROVIDER_ORDER = ['groq', 'gemini', 'openai', 'anthropic', 'deepseek', 'openrouter', 'mistral', 'xai', 'together', 'cohere'];

// Endpoints that list models also return ones that cannot answer a chat request.
const NON_CHAT_MODEL = /embed|whisper|tts|audio|speech|image|imagen|vision-preview|moderation|guard|realtime|live|transcribe|dall-e|veo|lyria|sora|rerank|search|instruct-0914|orpheus|robotics|computer-use/i;

/** @param {unknown} name */
export function canonicalProvider(name) {
  const id = String(name || '').toLowerCase().trim();
  return ALIASES[id] || id;
}

/** @param {unknown} name */
export function isKnownProvider(name) {
  return Object.prototype.hasOwnProperty.call(PROVIDERS, canonicalProvider(name));
}

/** Reads a provider's key from the environment. Never falls back to another provider's key. */
export function envKeyFor(provider, env = process.env) {
  const spec = PROVIDERS[canonicalProvider(provider)];
  if (!spec) return '';
  for (const name of spec.env) {
    const value = (env[name] || '').trim();
    if (value) return value;
  }
  return '';
}

export function envModelFor(provider, env = process.env) {
  return (env[`${canonicalProvider(provider).toUpperCase()}_MODEL`] || '').trim();
}

/** Providers that have a key in the environment, in default order. */
export function configuredProviders(env = process.env) {
  const rest = Object.keys(PROVIDERS).filter((id) => !DEFAULT_PROVIDER_ORDER.includes(id));
  return [...DEFAULT_PROVIDER_ORDER, ...rest].filter((id) => envKeyFor(id, env));
}

export function isChatModel(id) {
  return !NON_CHAT_MODEL.test(id);
}

function compareVersionsDesc(a, b) {
  const numbers = (s) => (s.match(/\d+/g) || []).map(Number);
  const left = numbers(a);
  const right = numbers(b);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const diff = (right[i] ?? -1) - (left[i] ?? -1);
    if (diff !== 0) return diff;
  }
  return a.localeCompare(b);
}

/** Picks the best default from a live model list, newest version first within each rank. */
export function pickDefaultModel(provider, models) {
  const spec = PROVIDERS[canonicalProvider(provider)];
  const chatModels = (models || []).filter(isChatModel);
  if (!spec) return chatModels[0] || '';
  for (const rule of spec.prefer) {
    const hits = chatModels.filter((id) => (typeof rule === 'string' ? id === rule : rule.test(id)));
    if (hits.length > 0) return hits.sort(compareVersionsDesc)[0];
  }
  return chatModels.includes(spec.fallback) ? spec.fallback : chatModels[0] || spec.fallback;
}
