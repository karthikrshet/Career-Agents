/**
 * One chat client for every provider: OpenAI-compatible APIs, Anthropic and Azure.
 * Used by the CLI and MCP server directly and by the web gateway through its router.
 */

import { PROVIDERS, canonicalProvider, envModelFor, isChatModel, pickDefaultModel } from './providers.js';
import { readSSEData } from '../ai-router/utils/sse-reader.js';

const DEFAULT_TIMEOUT_MS = 60_000;
const MODEL_CACHE_TTL_MS = 60 * 60 * 1000;
const modelCache = new Map();

export class ProviderError extends Error {
  /**
   * @param {string} message
   * @param {{ provider: string, status?: number, code: string, retryAfterSeconds?: number, detail?: string }} info
   */
  constructor(message, info) {
    super(message);
    this.name = 'ProviderError';
    this.provider = info.provider;
    this.status = info.status ?? 0;
    this.code = info.code;
    this.retryAfterSeconds = info.retryAfterSeconds;
    this.detail = info.detail;
  }
}

function classify(status, body) {
  const text = body.toLowerCase();
  if (/model_not_found|model_decommissioned|decommissioned|model.{0,40}(not found|does not exist|no longer)/.test(text)) return 'MODEL_NOT_FOUND';
  if (status === 401 || status === 403 || /invalid.{0,10}api.?key|api key not valid|incorrect api key/.test(text)) return 'AUTH_FAILED';
  if (status === 404) return 'MODEL_NOT_FOUND';
  if (status === 402 || /insufficient_quota|billing|credit balance|quota/.test(text)) return 'QUOTA_EXCEEDED';
  if (status === 429) return 'RATE_LIMITED';
  if (status === 413 || /context.?length|too many tokens|maximum context/.test(text)) return 'CONTEXT_TOO_LONG';
  if (status >= 500) return 'UNAVAILABLE';
  return 'INVALID_INPUT';
}

const MESSAGES = {
  MODEL_NOT_FOUND: (label) => `${label} does not offer the selected model. Choose another model.`,
  AUTH_FAILED: (label) => `${label} rejected the API key.`,
  QUOTA_EXCEEDED: (label) => `The ${label} account is out of quota or credit.`,
  RATE_LIMITED: (label) => `${label} is rate limiting this key. Try again shortly.`,
  CONTEXT_TOO_LONG: (label) => `The request is longer than this ${label} model accepts.`,
  UNAVAILABLE: (label) => `${label} is unavailable right now.`,
  INVALID_INPUT: (label) => `${label} rejected the request.`,
  TIMEOUT: (label) => `${label} did not answer in time.`,
  EMPTY_RESPONSE: (label) => `${label} returned an empty answer.`
};

function providerError(provider, code, extra = {}) {
  const label = PROVIDERS[provider]?.label || provider;
  return new ProviderError(MESSAGES[code](label), { provider, code, ...extra });
}

/** Resolves the root that `/chat/completions`, `/messages` and `/models` hang off. */
export function resolveBaseUrl(provider, baseUrl = '') {
  const id = canonicalProvider(provider);
  const spec = PROVIDERS[id];
  if (!spec) throw new Error(`Unknown AI provider: ${provider}`);
  const custom = String(baseUrl || '').trim().replace(/\/+$/, '');

  if (id === 'azure') {
    if (!custom) throw new ProviderError('Azure OpenAI needs its endpoint URL.', { provider: id, code: 'INVALID_INPUT' });
    return /\/openai(\/|$)/.test(custom) ? custom : `${custom}/openai/v1`;
  }
  if (spec.local && custom) {
    return custom.replace(/\/(chat\/completions|models)$/, '');
  }
  return spec.baseUrl;
}

function buildHeaders(provider, apiKey) {
  const headers = { 'Content-Type': 'application/json' };
  const { auth } = PROVIDERS[provider];
  if (auth === 'bearer') headers.Authorization = `Bearer ${apiKey}`;
  else if (auth === 'azure') headers['api-key'] = apiKey;
  else if (auth === 'anthropic') {
    headers['x-api-key'] = apiKey;
    headers['anthropic-version'] = '2023-06-01';
  }
  return headers;
}

/** Anthropic takes the system prompt separately and wants alternating turns. */
export function toAnthropicPayload(messages) {
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const turns = [];
  for (const message of messages) {
    if (message.role === 'system' || !message.content) continue;
    const last = turns[turns.length - 1];
    if (last && last.role === message.role) last.content += `\n\n${message.content}`;
    else turns.push({ role: message.role, content: message.content });
  }
  if (turns.length === 0 || turns[0].role !== 'user') turns.unshift({ role: 'user', content: 'Begin.' });
  return { system: system || undefined, messages: turns };
}

function buildRequest(provider, root, { model, messages, temperature, maxTokens, stream }) {
  if (provider === 'anthropic') {
    return {
      url: `${root}/messages`,
      body: { model, ...toAnthropicPayload(messages), max_tokens: maxTokens, temperature, stream }
    };
  }
  const azureDeployment = provider === 'azure' && /\/deployments\//.test(root);
  const url = azureDeployment
    ? `${root.replace(/\/chat\/completions.*$/, '')}/chat/completions?api-version=2024-10-21`
    : `${root}/chat/completions`;
  const limitKey = provider === 'openai' || provider === 'azure' || provider === 'groq' ? 'max_completion_tokens' : 'max_tokens';
  return { url, body: { model, messages, temperature, [limitKey]: maxTokens, stream } };
}

// Newer models reject some parameters older ones need. Drop what the error names and retry.
function relaxBody(body, errorText) {
  const text = errorText.toLowerCase();
  const next = { ...body };
  let changed = false;
  if ('temperature' in next && text.includes('temperature')) {
    delete next.temperature;
    changed = true;
  }
  if ('max_tokens' in next && text.includes('max_tokens') && text.includes('max_completion_tokens')) {
    next.max_completion_tokens = next.max_tokens;
    delete next.max_tokens;
    changed = true;
  } else if ('max_completion_tokens' in next && /(unknown|unrecognized|unsupported|extra).{0,60}max_completion_tokens/.test(text)) {
    next.max_tokens = next.max_completion_tokens;
    delete next.max_completion_tokens;
    changed = true;
  }
  return changed ? next : null;
}

function extractText(provider, json) {
  if (provider === 'anthropic') {
    return (json.content || []).filter((part) => part.type === 'text').map((part) => part.text).join('');
  }
  return json.choices?.[0]?.message?.content || '';
}

function extractUsage(provider, usage) {
  if (!usage) return null;
  return {
    inputTokens: usage.prompt_tokens ?? usage.input_tokens ?? 0,
    outputTokens: usage.completion_tokens ?? usage.output_tokens ?? 0
  };
}

/** A signal that fires after `ms` without activity, and follows the caller's signal. */
function idleTimeout(ms, parent) {
  const controller = new AbortController();
  let timedOut = false;
  let timer;
  const touch = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, ms);
  };
  const onParentAbort = () => controller.abort(parent.reason);
  if (parent?.aborted) controller.abort(parent.reason);
  else parent?.addEventListener('abort', onParentAbort, { once: true });
  touch();
  return {
    signal: controller.signal,
    touch,
    timedOut: () => timedOut,
    done: () => {
      clearTimeout(timer);
      parent?.removeEventListener('abort', onParentAbort);
    }
  };
}

/**
 * Lists the chat models an API key can use. Returns [] when the provider has no list.
 * @param {{ provider: string, apiKey?: string, baseUrl?: string, fetchImpl?: typeof fetch, signal?: AbortSignal, useCache?: boolean }} options
 * @returns {Promise<string[]>}
 */
export async function listModels({ provider, apiKey = '', baseUrl = '', fetchImpl = fetch, signal, useCache = true }) {
  const id = canonicalProvider(provider);
  const spec = PROVIDERS[id];
  if (!spec || spec.listsModels === false) return [];
  const root = resolveBaseUrl(id, baseUrl);
  const cacheKey = `${id}|${root}|${apiKey.slice(-6)}`;
  const cached = modelCache.get(cacheKey);
  if (useCache && cached && Date.now() - cached.at < MODEL_CACHE_TTL_MS) return cached.models;

  const res = await fetchImpl(`${root}/models`, {
    headers: buildHeaders(id, apiKey),
    signal: signal || AbortSignal.timeout(10_000)
  });
  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 500);
    throw providerError(id, classify(res.status, detail), { status: res.status, detail });
  }
  const json = await res.json();
  const rows = Array.isArray(json) ? json : json.data || json.models || [];
  const models = rows.map((m) => String(m.id || m.name || '').replace(/^models\//, '')).filter((m) => m && isChatModel(m));
  modelCache.set(cacheKey, { models, at: Date.now() });
  return models;
}

/** Turns a missing or "default" model into a concrete one. */
export async function resolveModel({ provider, model, apiKey = '', baseUrl = '', fetchImpl = fetch, env = process.env }) {
  const id = canonicalProvider(provider);
  if (model && model !== 'default') return model;
  const configured = envModelFor(id, env);
  if (configured) return configured;
  try {
    const models = await listModels({ provider: id, apiKey, baseUrl, fetchImpl });
    if (models.length > 0) return pickDefaultModel(id, models);
  } catch (err) {
    if (err instanceof ProviderError && err.code === 'AUTH_FAILED') throw err;
  }
  return PROVIDERS[id].fallback;
}

/**
 * Runs one chat completion.
 *
 * @param {Object} options
 * @param {string} options.provider
 * @param {string} [options.apiKey]
 * @param {string} [options.baseUrl]        Only used by Azure and local providers.
 * @param {string} [options.model]
 * @param {{role: 'system'|'user'|'assistant', content: string}[]} options.messages
 * @param {number} [options.temperature]
 * @param {number} [options.maxTokens]
 * @param {(chunk: string) => void} [options.onChunk]  Streams the answer when given.
 * @param {AbortSignal} [options.signal]
 * @param {number} [options.timeoutMs]      Longest silence allowed, not the total duration.
 * @param {typeof fetch} [options.fetchImpl]
 * @returns {Promise<{ text: string, provider: string, model: string, requestedModel: string, usage: {inputTokens: number, outputTokens: number} | null }>}
 */
export async function completeChat({
  provider,
  apiKey = '',
  baseUrl = '',
  model = '',
  messages,
  temperature = 0.7,
  maxTokens = 4096,
  onChunk,
  signal,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  fetchImpl = fetch
}) {
  const id = canonicalProvider(provider);
  const spec = PROVIDERS[id];
  if (!spec) throw new Error(`Unknown AI provider: ${provider}`);
  if (spec.auth !== 'none' && !apiKey) {
    throw new ProviderError(`No API key is configured for ${spec.label}.`, { provider: id, code: 'MISSING_KEY' });
  }

  const root = resolveBaseUrl(id, baseUrl);
  const headers = buildHeaders(id, apiKey);
  const stream = typeof onChunk === 'function';
  let activeModel = await resolveModel({ provider: id, model, apiKey, baseUrl, fetchImpl });
  let triedDefaultModel = !model || model === 'default';
  let request = buildRequest(id, root, { model: activeModel, messages, temperature, maxTokens, stream });
  let relaxations = 0;

  while (true) {
    const idle = idleTimeout(timeoutMs, signal);
    try {
      const res = await fetchImpl(request.url, {
        method: 'POST',
        headers,
        body: JSON.stringify(request.body),
        signal: idle.signal
      });

      if (!res.ok) {
        const detail = (await res.text().catch(() => '')).slice(0, 1000);
        const code = classify(res.status, detail);

        if (res.status === 400 && relaxations < 2) {
          const relaxed = relaxBody(request.body, detail);
          if (relaxed) {
            request = { ...request, body: relaxed };
            relaxations++;
            continue;
          }
        }
        if (code === 'MODEL_NOT_FOUND' && !triedDefaultModel) {
          // A saved model name outlived the model. Use the provider's current default.
          triedDefaultModel = true;
          const replacement = await resolveModel({ provider: id, apiKey, baseUrl, fetchImpl });
          if (replacement && replacement !== activeModel) {
            activeModel = replacement;
            request = buildRequest(id, root, { model: activeModel, messages, temperature, maxTokens, stream });
            continue;
          }
        }
        const retryAfter = Number.parseInt(res.headers.get('retry-after') || '', 10);
        throw providerError(id, code, {
          status: res.status,
          detail,
          retryAfterSeconds: Number.isFinite(retryAfter) ? retryAfter : undefined
        });
      }

      let text = '';
      let usage = null;
      if (stream && res.body) {
        await readSSEData(res.body, (data) => {
          idle.touch();
          let event;
          try {
            event = JSON.parse(data);
          } catch {
            return;
          }
          if (event.type === 'error' || event.error) {
            throw providerError(id, 'UNAVAILABLE', { detail: JSON.stringify(event.error || event).slice(0, 500) });
          }
          const delta = id === 'anthropic'
            ? (event.type === 'content_block_delta' && event.delta?.text) || ''
            : event.choices?.[0]?.delta?.content || '';
          usage = extractUsage(id, event.usage || event.message?.usage) || usage;
          if (delta) {
            text += delta;
            onChunk(delta);
          }
        });
      } else {
        const json = await res.json();
        text = extractText(id, json);
        usage = extractUsage(id, json.usage);
      }

      if (!text.trim()) throw providerError(id, 'EMPTY_RESPONSE');
      return { text, provider: id, model: activeModel, requestedModel: model || activeModel, usage };
    } catch (err) {
      if (idle.timedOut()) throw providerError(id, 'TIMEOUT');
      if (err instanceof ProviderError || signal?.aborted) throw err;
      throw providerError(id, 'UNAVAILABLE', { detail: err instanceof Error ? err.message : String(err) });
    } finally {
      idle.done();
    }
  }
}

/** Parses the JSON object in a model answer, tolerating code fences and surrounding prose. */
export function parseJsonAnswer(text) {
  const cleaned = String(text || '').replace(/```(?:json)?/gi, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start === -1 || end <= start) throw new Error('The model did not return JSON.');
    return JSON.parse(cleaned.slice(start, end + 1));
  }
}

export function clearModelCache() {
  modelCache.clear();
}
