import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { RESUME, root, useTemporaryHome } from './helpers.js';

const home = useTemporaryHome();
const { TOOLS, callTool, methods } = await import('../mcp/server.js');
const { createDispatcher } = await import('../mcp/protocol.js');
const { validate } = await import('../mcp/validate.js');
const dispatch = createDispatcher(methods);
const request = (method, params) => dispatch({ jsonrpc: '2.0', id: 1, method, params });
const call = async (name, args) => {
  const result = await callTool(name, args);
  assert.ok(!result.isError, `${name}: ${result.content[0].text}`);
  return result.structuredContent;
};
const callError = async (name, args) => {
  const result = await callTool(name, args);
  assert.equal(result.isError, true, `${name} should fail`);
  return result.content[0].text;
};

describe('protocol', () => {
  test('negotiates a version it supports', async () => {
    assert.equal((await request('initialize', { protocolVersion: '2025-06-18' })).result.protocolVersion, '2025-06-18');
    assert.equal((await request('initialize', { protocolVersion: '1999-01-01' })).result.protocolVersion, '2025-11-25');
  });

  test('never answers notifications', async () => {
    assert.equal(await dispatch({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
    assert.equal(await dispatch({ jsonrpc: '2.0', method: 'unknown' }), null);
    assert.equal(await dispatch({ jsonrpc: '2.0', id: 9, result: {} }), null);
  });

  test('uses the right error codes', async () => {
    assert.equal((await request('nope')).error.code, -32601);
    assert.equal((await request('constructor')).error.code, -32601);
    assert.equal((await request('tools/call', { name: 'nope' })).error.code, -32602);
    assert.equal((await request('resources/read', { uri: 'career-agents://registry/../../package.json' })).error.code, -32002);
    assert.equal((await dispatch({ id: 1 })).error.code, -32600);
  });

  test('serves requests over stdio and exits when stdin closes', async () => {
    const child = spawn(process.execPath, [path.join(root, 'scripts', 'cli.js'), 'mcp'], { env: { ...process.env, CAREER_AGENTS_HOME: home } });
    const lines = [];
    readline.createInterface({ input: child.stdout }).on('line', (line) => lines.push(JSON.parse(line)));
    child.stdin.end(['{', JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }), JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }), JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' })].join('\n') + '\n');
    const code = await new Promise((resolve) => child.on('close', resolve));
    assert.equal(code, 0);
    assert.deepEqual(lines.map((line) => line.error?.code ?? line.id).sort(), [-32700, 1, 2]);
  });
});

describe('tools', () => {
  test('every tool has a schema and says whether it changes anything', () => {
    const names = TOOLS.flatMap((tool) => [tool.name, ...(tool.aliases || [])]);
    assert.equal(new Set(names).size, names.length);
    for (const tool of TOOLS) {
      assert.equal(tool.inputSchema.type, 'object', tool.name);
      assert.equal(typeof tool.annotations.readOnlyHint, 'boolean', tool.name);
      assert.ok(tool.description.length > 20, tool.name);
    }
  });

  test('checks arguments', async () => {
    assert.match(await callError('search_agents', {}), /query is required/);
    assert.match(await callError('search_agents', { query: 5 }), /must be string/);
    assert.match(await callError('career_pipeline_track', { action: 'drop' }), /must be one of/);
    assert.deepEqual(validate({ type: ['string', 'array'], items: { type: 'string' } }, ['a', 1]), ['arguments[1] must be string, not integer']);
  });

  test('finds agents under any spelling', async () => {
    const [a, b, c] = await Promise.all(['react', 'reactjs', 'react.js'].map((query) => call('search_agents', { query })));
    assert.deepEqual([a.count, a.agents], [b.count, c.agents]);
    assert.equal((await call('search_agents', { query: 'ats-resume-reviewer' })).agents[0].id, 'ats-resume-reviewer');
    assert.ok((await call('agent_details', { agentId: 'ats-resume-reviewer' })).prompt.length > 1000);
    assert.match(await callError('agent_details', { agentId: 'resume-reviewr' }), /no agent/);
  });

  test('gives reasons for recommendations', async () => {
    const result = await call('recommend_agents', { skills: ['React', 'Next.js'], experience: 'mid', role: 'software-engineer' });
    assert.ok(result.recommended_agents.length > 0 && result.recommended_agents.every((agent) => agent.reasons.length > 0));
  });

  test('explores the knowledge graph', async () => {
    assert.equal((await call('knowledge_graph', { entity: 'Show all paths from Salesforce to GraphQL' })).path_found, true);
    assert.ok((await call('knowledge_graph', { entity: 'Prioritization Frameworks' })).paths.includes('Product Manager'));
    assert.ok((await call('knowledge_graph', { entity: 'Show all workflows related to System Design' })).workflows.length > 0);
  });

  test('says when a company has no profile', async () => {
    assert.ok((await call('company_dossier', { company: 'google' })).interview_process.length > 0);
    assert.equal((await call('company_track', { company: '../package' })).found, false);
    assert.equal((await call('interview_plan', { role: 'SWE' })).track, null);
  });

  test('works from a saved resume, and explains when there is none', async () => {
    assert.match(await callError('analyze_resume', {}), /save_resume/);
    await call('save_resume', { content: RESUME });
    assert.ok((await call('analyze_resume', {})).ats_score > 40);
    const match = await call('job_match', { jobDescription: 'Go and Kubernetes' });
    assert.deepEqual([match.match_score, match.gaps], [50, ['Kubernetes']]);
    assert.ok((await call('career_gap_analysis', { target_company: 'stripe' })).weaknesses.length > 0);
    assert.ok((await call('generate_cover_letter', { jobDescription: 'Go', company: 'Acme' })).cover_letter.includes('Asha Rao'));
    assert.ok((await call('search_memory', { query: 'refund' })).matches.some((item) => item.source === 'resume'));
  });

  test('parallel calls do not mix their inputs', async () => {
    const [strong, weak] = await Promise.all([call('analyze_resume', { resumeText: RESUME }), call('analyze_resume', { resumeText: 'Bob\nhard working' })]);
    assert.ok(strong.ats_score > weak.ats_score);
  });

  test('tracks applications without losing fields', async () => {
    await call('career_pipeline_track', { action: 'add', company: 'Northwind', role: 'Platform Engineer', status: 'interviewing', link: 'https://example.com/1' });
    await call('career_pipeline_track', { action: 'add', company: 'northwind', role: 'platform engineer', notes: 'Referral' });
    await call('career_pipeline_track', { action: 'add', company: 'Northwind', role: 'Data Engineer' });
    assert.match(await callError('career_pipeline_track', { action: 'status', company: 'Northwind', status: 'offer' }), /several applications/);
    await call('career_pipeline_track', { action: 'status', company: 'Northwind', role: 'Data Engineer', status: 'offer' });
    const { entries } = await call('career_pipeline_track', { action: 'list' });
    assert.deepEqual(entries.map((entry) => [entry.role, entry.status, entry.link, entry.notes]), [['Platform Engineer', 'interviewing', 'https://example.com/1', 'Referral'], ['Data Engineer', 'offer', '', '']]);
  });

  test('writes files only inside its own folder', async () => {
    const { path: file } = await call('generate_resume_docx', { outputPath: 'exports/a.docx' });
    assert.equal(file, path.join(home, 'exports', 'a.docx'));
    assert.match(await callError('generate_resume_docx', { outputPath: '../../x.docx' }), /only be written/);
    assert.match(await callError('generate_resume_pdf', { outputPath: '/etc/x.pdf' }), /only be written/);
    assert.ok((await call('generate_interview_prep_pdf', { qaPairs: '[{"question":"ನಮಸ್ಕಾರ","answer":"₹5"}]' })).warning);
    const sheet = await call('generate_career_roadmap_xlsx', { targetRole: 'SRE', phases: [{ phase: '=1+1', tasks: ['a'], status: 'completed' }] });
    const { default: JSZip } = await import('jszip');
    const xml = await (await JSZip.loadAsync(fs.readFileSync(sheet.path))).file('xl/worksheets/sheet1.xml').async('text');
    assert.match(xml, /t="inlineStr"><is><t xml:space="preserve">=1\+1</, 'text is not run as a formula');
    assert.doesNotMatch(xml, /<f>/);
  });

  test('GitHub writes need a token', async () => {
    const saved = { GITHUB_TOKEN: process.env.GITHUB_TOKEN, GH_TOKEN: process.env.GH_TOKEN };
    delete process.env.GITHUB_TOKEN;
    delete process.env.GH_TOKEN;
    try {
      assert.match(await callError('github_push_file', { owner: 'a', repo: 'b', filePath: 'c', content: 'd' }), /GITHUB_TOKEN/);
    } finally {
      for (const [name, value] of Object.entries(saved)) if (value !== undefined) process.env[name] = value;
    }
  });
});

describe('prompts and resources', () => {
  test('exposes every agent as a prompt, in pages', async () => {
    const seen = [];
    let cursor;
    do {
      const { result } = await request('prompts/list', { cursor });
      seen.push(...result.prompts);
      cursor = result.nextCursor;
    } while (cursor);
    const { agents } = JSON.parse(fs.readFileSync(path.join(root, 'agent-registry.json'), 'utf8'));
    assert.equal(seen.length, agents.length);
    const { result } = await request('prompts/get', { name: 'rag-architect', arguments: { task: 'Pick a vector store' } });
    assert.ok(result.messages[0].content.text.endsWith('My request: Pick a vector store'));
  });

  test('reads registries and single agents', async () => {
    const { result } = await request('resources/list');
    assert.equal(result.resources.length, 7);
    for (const { uri } of result.resources) assert.doesNotThrow(async () => JSON.parse((await request('resources/read', { uri })).result.contents[0].text));
    assert.ok((await request('resources/read', { uri: 'career-agents://agent/rag-architect' })).result.contents[0].text.includes('RAG'));
  });
});
