/** `career-agents run`: chat with an agent through the AI provider you have a key for. */
import fs from 'fs';
import readline from 'readline';
import { completeChat, configuredProviders, envKeyFor, envModelFor, PROVIDERS, ProviderError } from '../ai-core/index.js';
import { c, fail } from './output.js';

const HISTORY_LIMIT = 40;

/** The provider to use: --provider, then the first one with a key, then a local Ollama if named. */
export function selectProvider(requested = '') {
  if (requested) {
    const spec = PROVIDERS[requested];
    if (!spec) throw new Error(`Unknown provider "${requested}". Use one of: ${Object.keys(PROVIDERS).join(', ')}.`);
    if (!spec.local && !envKeyFor(requested)) throw new Error(`No API key for ${spec.label}. Set ${[].concat(spec.env).join(' or ')}.`);
    return requested;
  }
  return configuredProviders()[0] || '';
}

export async function askAgent({ systemPrompt, messages, provider, model, onChunk, signal, fetchImpl }) {
  return completeChat({
    provider,
    apiKey: envKeyFor(provider),
    baseUrl: provider === 'azure' ? process.env.AZURE_OPENAI_ENDPOINT || '' : provider === 'ollama' ? process.env.OLLAMA_BASE_URL || '' : provider === 'lmstudio' ? process.env.LMSTUDIO_BASE_URL || '' : '',
    model: model || envModelFor(provider),
    messages: [{ role: 'system', content: systemPrompt }, ...messages],
    maxTokens: 4096,
    onChunk,
    signal,
    ...(fetchImpl ? { fetchImpl } : {})
  });
}

export async function executeAgent(agent, promptFile, { provider: requested = '', model = '', message = '' } = {}) {
  let provider;
  try {
    provider = selectProvider(requested);
  } catch (err) {
    return fail(err.message);
  }
  if (!provider) {
    const keys = Object.values(PROVIDERS).filter((spec) => !spec.local && spec.env).slice(0, 5).map((spec) => [].concat(spec.env)[0]);
    return fail(`No AI provider is set up, so ${agent.name} cannot answer.\nSet one of ${keys.join(', ')}, or run a local model with --provider ollama.\nTo use the prompt in another app instead: career-agents use ${agent.id}`);
  }
  const systemPrompt = fs.readFileSync(promptFile, 'utf8');
  const history = [];

  const ask = async (text) => {
    history.push({ role: 'user', content: text });
    process.stdout.write(`\n${c.bold}${agent.name}:${c.reset} `);
    try {
      const result = await askAgent({ systemPrompt, messages: history.slice(-HISTORY_LIMIT), provider, model, onChunk: (chunk) => process.stdout.write(chunk) });
      history.push({ role: 'assistant', content: result.text });
      process.stdout.write('\n');
      return result;
    } catch (err) {
      history.pop();
      process.stdout.write('\n');
      fail(err instanceof ProviderError ? err.message : `The request failed: ${err.message}`);
      return null;
    }
  };

  if (message) return ask(message);

  console.log(`\n${c.bold}${agent.name}${c.reset} using ${PROVIDERS[provider].label}. Type "exit" to stop.`);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.setPrompt(`\n${c.bold}You:${c.reset} `);
  rl.prompt();
  for await (const line of rl) {
    const text = line.trim();
    if (/^(exit|quit)$/i.test(text)) break;
    if (text) {
      await ask(text);
      process.exitCode = 0;
    }
    rl.prompt();
  }
  rl.close();
}
