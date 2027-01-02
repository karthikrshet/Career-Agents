import assert from 'node:assert/strict';
import test from 'node:test';
import { completeChat, configuredProviders, envKeyFor, envModelFor, PROVIDERS } from '../packages/ai-core/index.js';

const id = 'aiapi_network';

test('AI API uses only its own key and model variables', () => {
  assert.equal(envKeyFor(id, { OPENAI_API_KEY: 'openai-key' }), '');
  const env = { AIAPI_NETWORK_API_KEY: 'aiapi-key', AIAPI_NETWORK_MODEL: 'glm-5.3-flash' };
  assert.equal(envKeyFor(id, env), 'aiapi-key');
  assert.equal(envModelFor(id, env), 'glm-5.3-flash');
});

test('AI API never goes before another provider that has a key', () => {
  const env = { AIAPI_NETWORK_API_KEY: 'aiapi-key', AI21_API_KEY: 'ai21-key', AZURE_OPENAI_API_KEY: 'azure-key' };
  assert.deepEqual(configuredProviders(env), ['ai21', 'azure', id]);
});

test('AI API gets its requests at its own address with its own key', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, ...init });
    if (url.endsWith('/models')) return Response.json({ data: [{ id: 'another-chat-model' }, { id: 'glm-5.3-flash' }, { id: 'gpt-6.1-terra' }] });
    return Response.json({ choices: [{ message: { content: 'ready' } }] });
  };
  const messages = [{ role: 'user', content: 'Reply with the single word: ready' }];
  const result = await completeChat({ provider: id, apiKey: 'aiapi-key', messages, fetchImpl });

  assert.equal(result.text, 'ready');
  assert.deepEqual(calls.map((call) => call.url), [`${PROVIDERS[id].baseUrl}/models`, 'https://api.aiapi.network/v1/chat/completions']);
  assert.ok(calls.every((call) => call.headers.Authorization === 'Bearer aiapi-key'));
  assert.equal(JSON.parse(calls[1].body).model, 'gpt-6.1-terra');
});
