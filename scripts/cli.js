#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import readline from 'readline/promises';
import { spawnSync } from 'child_process';
import {
  agentPrompt, findById, listAgents, listBundles, listCareerPaths, listCompanies, listDivisions, listTemplates, listWorkflows,
  packageRoot as root, packageVersion, readData, readPackageFile, searchAgents
} from '../packages/core/registry.js';
import { c, exportsPath, fail, parseArgs, scoreColor, writeOutput } from '../packages/core/output.js';
import { resolveDataDir } from '../packages/core/data-dir.js';

const heading = (text) => console.log(`\n${c.bold}${text}${c.reset}\n`);

function readFeatures() {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, 'features.json'), 'utf8'));
  } catch {
    return {};
  }
}

const FEATURE_NAMES = { resumeStudio: 'Resume tools', githubAnalyzer: 'GitHub analyzer', linkedinAnalyzer: 'LinkedIn analyzer', mockInterview: 'Mock interviews', dashboard: 'Dashboard' };

/** Features are on unless features.json turns them off. */
function requireFeature(name) {
  if (readFeatures()[name] !== false) return true;
  console.log(`\n${c.yellow}Feature Disabled${c.reset}\n${FEATURE_NAMES[name]} is disabled behind a feature flag. Set "${name}": true in features.json to use it.\n`);
  process.exitCode = 1;
  return false;
}

function requireAgent(id) {
  if (!id) return void fail('Name an agent. Find one with: career-agents search <keyword>');
  const agent = findById(listAgents(), id);
  if (agent) return agent;
  const similar = searchAgents(id.replace(/-/g, ' '), { limit: 3 }).map((item) => item.id);
  return void fail(`There is no agent called "${id}".${similar.length ? ` Did you mean: ${similar.join(', ')}?` : ''}`);
}

// Agents

function listAll(args) {
  const division = args[0];
  if (division) {
    const agents = listAgents().filter((agent) => agent.division === division.toLowerCase());
    if (agents.length === 0) return fail(`There is no division called "${division}". Divisions: ${listDivisions().map((item) => item.division).join(', ')}`);
    heading(`${agents.length} agents in ${division}`);
    agents.forEach((agent) => console.log(`  ${c.green}${agent.id}${c.reset}  ${c.gray}${agent.description}${c.reset}`));
    return console.log();
  }
  heading(`${listAgents().length} agents in ${listDivisions().length} divisions`);
  listDivisions().forEach((item) => console.log(`  ${c.green}${item.division.padEnd(20)}${c.reset} ${String(item.count).padStart(3)}  ${item.name}`));
  console.log('\nSee one division with: career-agents list <division>\n');
}

function searchCatalog(args) {
  const query = args.join(' ').trim();
  if (!query) return fail('Usage: career-agents search <keywords>');
  const agents = searchAgents(query, { limit: 10 });
  const words = query.toLowerCase().split(/\s+/);
  const matches = (item) => words.every((word) => `${item.id} ${item.name} ${item.description} ${(item.skills || item.core_skills || []).join(' ')}`.toLowerCase().includes(word));
  const groups = [
    ['Agents', agents, 'run'], ['Workflows', listWorkflows().filter(matches), 'workflows'], ['Career paths', listCareerPaths().filter(matches), 'path'],
    ['Companies', listCompanies().filter(matches), 'company'], ['Bundles', listBundles().filter(matches), 'bundle']
  ].filter(([, items]) => items.length > 0);
  if (groups.length === 0) return console.log(`\nNothing matches "${query}".\n`);
  for (const [title, items, command] of groups) {
    heading(title);
    items.slice(0, 10).forEach((item) => console.log(`  ${c.green}${item.id}${c.reset}  ${item.name}\n    ${c.gray}${item.description}${c.reset}`));
    console.log(`\n  career-agents ${command} ${items[0].id}`);
  }
  console.log();
}

function showAgent(args) {
  const agent = requireAgent(args[0]);
  if (agent) process.stdout.write(`${agentPrompt(agent).trim()}\n`);
}

async function runAgent(args) {
  const { options, positional: [id, ...words] } = parseArgs(args);
  const agent = requireAgent(id);
  if (!agent) return;
  if (options.export) return exportAgent(agent, options.export);
  const { executeAgent } = await import('../packages/core/executor.js');
  await executeAgent(agent, path.join(root, agent.filename), { provider: options.provider, model: options.model, message: words.join(' ') });
}

const FORMATS = {
  markdown: { extension: 'md', render: (pack) => pack.agents.map((agent) => agent.prompt.trim()).join('\n\n---\n\n') + '\n' },
  txt: { extension: 'txt', render: (pack) => pack.agents.map((agent) => agent.prompt.trim()).join(`\n\n${'='.repeat(60)}\n\n`) + '\n' },
  json: { extension: 'json', render: (pack) => `${JSON.stringify(pack, null, 2)}\n` },
  yaml: {
    extension: 'yaml',
    render: (pack) => [`name: ${JSON.stringify(pack.name)}`, 'agents:', ...pack.agents.flatMap((agent) => [`  - id: ${agent.id}`, `    name: ${JSON.stringify(agent.name)}`, '    prompt: |-', ...agent.prompt.trim().split(/\r?\n/).map((line) => (line ? `      ${line}` : ''))]), ''].join('\n')
  }
};
const formatOf = (name) => FORMATS[{ md: 'markdown', text: 'txt', yml: 'yaml' }[name] || name];

function writePack(fileName, pack, formatName) {
  const format = formatOf(String(formatName || '').toLowerCase());
  if (!format) return fail(`Unknown format "${formatName}". Use one of: ${Object.keys(FORMATS).join(', ')}.`);
  console.log(`\n${c.green}Exported ${pack.agents.length} agent${pack.agents.length === 1 ? '' : 's'} to${c.reset} ${writeOutput(exportsPath('packs', `${fileName}.${format.extension}`), format.render(pack))}\n`);
}

const toPack = (name, agents) => ({ name, agents: agents.map((agent) => ({ id: agent.id, name: agent.name, prompt: agentPrompt(agent) })) });
const agentsById = (ids = []) => ids.map((id) => findById(listAgents(), typeof id === 'string' ? id : id.id)).filter(Boolean);
const exportAgent = (agent, format) => writePack(agent.id, toPack(agent.name, [agent]), format);

function exportPack(args) {
  const [type, id, format = 'markdown'] = args;
  const sources = { bundle: [listBundles, 'agents'], company: [listCompanies, 'agents'], path: [listCareerPaths, 'recommended_agents'], agent: [listAgents] };
  if (!Object.hasOwn(sources, type || '') || !id) return fail(`Usage: career-agents export <${Object.keys(sources).join('|')}> <id> [${Object.keys(FORMATS).join('|')}]`);
  const [list, field] = sources[type];
  const item = findById(list(), id);
  if (!item) return fail(`There is no ${type} called "${id}". Available: ${list().slice(0, 30).map((entry) => entry.id).join(', ')}`);
  writePack(`${type}_${item.id}`, toPack(item.name, field ? agentsById(item[field]) : [item]), format);
}

async function useAgent(args) {
  const { options, positional: [id, tool] } = parseArgs(args, { flags: ['dry-run', 'force'] });
  const { TOOLS, buildToolFile, installAgent } = await import('../packages/core/install.js');
  if (!id || !tool) return fail(`Usage: career-agents use <agent-id> <${Object.keys(TOOLS).join('|')}> [--dry-run] [--force]`);
  const agent = requireAgent(id);
  if (!agent) return;
  if (options['dry-run']) {
    const output = buildToolFile(agent, agentPrompt(agent), tool.toLowerCase());
    return console.log(`\n${c.bold}Would write ${output.file}${c.reset}\n\n${output.content}`);
  }
  const result = installAgent(agent, agentPrompt(agent), tool.toLowerCase(), { force: Boolean(options.force) });
  console.log(`\n${c.green}Added ${agent.name}:${c.reset} ${result.path}\n${result.next}\n`);
}

async function launch(args) {
  const [id, platformName] = args;
  if (!id) return fail('Usage: career-agents launcher <agent-or-bundle> [platform]');
  const bundle = findById(listBundles(), id);
  const agents = bundle ? agentsById(bundle.agents) : [requireAgent(id)].filter(Boolean);
  if (agents.length === 0) return;
  const { platforms } = readData('launcher/launcher-registry.json');
  const platform = platforms[(platformName || readData('launcher/launcher-config.json').default_platform).toLowerCase()];
  if (!platform) return fail(`Unknown platform "${platformName}". Use one of: ${Object.keys(platforms).join(', ')}.`);
  const { copyToClipboard, openInBrowser } = await import('../packages/core/system.js');
  const prompt = agents.map((agent) => agentPrompt(agent).trim()).join('\n\n---\n\n');
  if (copyToClipboard(prompt)) console.log(`\n${c.green}Copied the prompt.${c.reset} Paste it into ${platform.name}.`);
  else console.log(`\n${c.yellow}No clipboard tool found.${c.reset} The prompt is in ${writeOutput(exportsPath('packs', `${id}.md`), prompt)}`);
  if (!(await openInBrowser(platform.url))) console.log(`Open ${platform.url}`);
  console.log();
}

// Catalog

function showWorkflows(args) {
  if (args[0]) {
    const workflow = findById(listWorkflows(), args[0]);
    return workflow ? console.log(`\n${readPackageFile(workflow.filename).trim()}\n`) : fail(`There is no workflow called "${args[0]}".`);
  }
  heading('Workflows');
  listWorkflows().forEach((item) => console.log(`  ${c.green}${item.id}${c.reset}  ${item.name}\n    ${c.gray}${item.description}${c.reset}`));
  console.log('\nRead one with: career-agents workflows <id>\n');
}

async function showBundles(args) {
  const id = args[0] === 'run' ? args[1] : args[0];
  if (!id) {
    heading('Bundles');
    listBundles().forEach((item) => console.log(`  ${c.green}${item.id}${c.reset}  ${item.name} (${item.agents.length} agents)\n    ${c.gray}${item.description}${c.reset}`));
    return console.log('\nSee one with: career-agents bundle <id>\n');
  }
  const bundle = findById(listBundles(), id);
  if (!bundle) return fail(`There is no bundle called "${id}".`);
  heading(bundle.name);
  console.log(`${bundle.description}\n`);
  agentsById(bundle.agents).forEach((agent, index) => console.log(`  ${index + 1}. ${c.green}${agent.id}${c.reset}  ${c.gray}${agent.description}${c.reset}`));
  console.log(`\n  career-agents run <agent-id>\n  career-agents export bundle ${bundle.id}\n`);
}

function showPath(args) {
  const id = args[0];
  if (!id) {
    heading('Career paths');
    listCareerPaths().forEach((item) => console.log(`  ${c.green}${item.id}${c.reset}  ${item.name}\n    ${c.gray}${item.description}${c.reset}`));
    return console.log();
  }
  const item = findById(listCareerPaths(), id);
  if (!item) return fail(`There is no career path called "${id}". Available: ${listCareerPaths().map((entry) => entry.id).join(', ')}`);
  heading(item.name);
  console.log(`${item.description}\n\n  Skills:    ${item.core_skills.join(', ')}\n  Agents:    ${item.recommended_agents.join(', ')}\n  Workflows: ${item.recommended_workflows.join(', ')}\n`);
}

async function showCompany(args) {
  const { runCareerPipelineCLI } = await import('../packages/pipeline/cli.js');
  if (args[0]) return runCareerPipelineCLI('deep', args);
  heading('Companies with an interview profile');
  listCompanies().forEach((item) => console.log(`  ${c.green}${item.id}${c.reset}  ${item.name}`));
  console.log();
}

function showGraph() {
  const graph = readData('knowledge-graph.json');
  const types = {};
  graph.nodes.forEach((node) => (types[node.type] = (types[node.type] || 0) + 1));
  heading('Knowledge graph');
  console.log(`  ${graph.nodes.length} nodes, ${graph.edges.length} connections\n`);
  Object.entries(types).forEach(([type, count]) => console.log(`  ${type.padEnd(14)} ${count}`));
  console.log();
}

// Guidance

async function ask(questions) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answers = {};
    for (const [name, question] of questions) answers[name] = (await rl.question(`${question} `)).trim();
    return answers;
  } finally {
    rl.close();
  }
}

async function recommendAgents(args) {
  const { options, positional } = parseArgs(args);
  let input = { skills: options.skills || positional.join(','), experience: options.level, company: options.company, role: options.role };
  if (!input.skills && !input.company && !input.role) {
    if (!process.stdin.isTTY) return fail('Usage: career-agents recommend --role <role> --skills "a, b" [--company <company>] [--level <level>]');
    input = await ask([['role', 'Which role do you want?'], ['skills', 'Your skills, separated by commas:'], ['experience', 'Your level (entry, mid, senior):'], ['company', 'A target company, if any:']]);
  }
  const { recommendProfile } = await import('../packages/core/recommender.js');
  recommendProfile(input.skills, input.experience, input.company, input.role);
}

async function assess(args) {
  const { options } = parseArgs(args);
  const { loadResume } = await import('../packages/resume/file-parser.js');
  const { calculateReadiness } = await import('../services/readiness.js');
  const resume = await loadResume(options.resume);
  const input = options.role || options.company || !process.stdin.isTTY
    ? { role: options.role || '', company: options.company || '', skills: options.skills || '' }
    : await ask([['role', 'Which role do you want?'], ['company', 'A target company, if any:'], ...(resume ? [] : [['skills', 'Your skills, separated by commas:']])]);
  if (!input.role && !input.company) return fail('Usage: career-agents assess --role <role> [--company <company>] [--resume <file> | --skills "a, b"]');
  const { resumeToText } = await import('../packages/resume/parse.js');
  const result = calculateReadiness({ skills: resume ? resume.skills : input.skills, resumeText: resume ? resumeToText(resume) : '' }, { role: input.role, company: input.company });
  heading(`Readiness for ${[input.role, input.company].filter(Boolean).join(' at ')}`);
  if (result.readinessScore === null) return fail('There is nothing to assess yet. Pass --resume <file> or --skills "a, b".');
  console.log(`  ${scoreColor(result.readinessScore)}${result.readinessScore}%${c.reset} of the usual requirements show in your ${resume ? 'resume' : 'skills'}\n`);
  console.log(`  Shown:   ${result.strengths.join(', ') || 'none'}\n  Missing: ${result.gaps.join(', ') || 'none'}\n`);
}

// Resume

async function handleResume(args) {
  const [command, ...rest] = args;
  const { options, positional } = parseArgs(rest);
  switch (command) {
    case 'templates':
      heading('Resume templates');
      listTemplates().forEach((item) => console.log(`  ${c.green}${item.id}${c.reset}  ${item.name} (${item.role}, ${item.experience_level})`));
      return console.log('\nStart from one with: career-agents resume build --template <id>\n');
    case 'build':
      return (await import('../packages/resume/builder.js')).runInteractiveBuilder(options.template || null);
    case 'save': {
      if (!positional[0]) return fail('Usage: career-agents resume save <file>');
      const { parseResumeFile, saveResume } = await import('../packages/resume/file-parser.js');
      const resume = await parseResumeFile(positional[0]);
      return console.log(`\n${c.green}Saved${c.reset} ${resume.header.name || 'your resume'} with ${resume.experience.length} jobs and ${resume.skills.length} skills.\nIt stays on this computer: ${saveResume(resume)}\n`);
    }
    case 'score':
      return (await import('../packages/resume/scorer.js')).runScorerCLI(positional[0], options);
    case 'match':
      return (await import('../packages/resume/job-match.js')).runJobMatchCLI(positional[0], positional[1]);
    case 'faang':
      return (await import('../packages/resume/faang.js')).runFaangCLI(positional[0], positional[1]);
    default:
      if (command && !['help', '--help', '-h'].includes(command)) fail(`Unknown resume command: ${command}`);
      console.log(`
Usage: career-agents resume <command>

  save <file>                   Remember your resume for the other commands (PDF, DOCX, MD, TXT, JSON)
  score <file> [--role <role>]  Score out of 100 with what to change
  match <file> <job>            Compare with a job description
  faang <file> <company>        Compare with a company's usual keywords
  build [--template <id>]       Answer questions and get a resume in three formats
  templates                     List the templates
`);
  }
}

// Maintenance

function runPython(script) {
  return import('./resolve-python.js').then(({ resolvePython }) => {
    const python = resolvePython();
    if (!python) return fail('Python 3 is needed for this command and was not found.');
    const result = spawnSync(python, [path.join(root, 'scripts', script)], { stdio: 'inherit' });
    if (result.status !== 0) process.exitCode = result.status || 1;
  });
}

async function doctor() {
  heading(`Career Agents ${packageVersion}`);
  let failed = false;
  const report = (ok, text, warning = false) => {
    console.log(`  ${ok ? `${c.green}ok  ` : warning ? `${c.yellow}note` : `${c.red}FAIL`}${c.reset} ${text}`);
    if (!ok && !warning) failed = true;
  };
  report(Number(process.versions.node.split('.')[0]) >= 20, `Node.js ${process.versions.node} (20 or newer needed)`);
  for (const file of ['agent-registry.json', 'divisions.json', 'workflow-registry.json', 'career-agents.json', 'companies.json', 'career-paths.json', 'launcher/launcher-registry.json']) {
    let problem = '';
    try {
      readData(file);
    } catch (err) {
      problem = `: ${err.message}`;
    }
    report(!problem, `${file}${problem}`);
  }
  const missing = readData('agent-registry.json').agents.filter((agent) => !fs.existsSync(path.join(root, agent.filename)));
  report(missing.length === 0, missing.length ? `Missing agent files: ${missing.map((agent) => agent.id).join(', ')}` : `${listAgents().length} agent files`);
  const dataDir = resolveDataDir();
  let writable = true;
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.accessSync(dataDir, fs.constants.W_OK);
  } catch {
    writable = false;
  }
  report(writable, `Your data folder: ${dataDir}`);
  const { configuredProviders } = await import('../packages/ai-core/index.js');
  const providers = configuredProviders();
  report(providers.length > 0, providers.length ? `AI provider keys: ${providers.join(', ')}` : 'No AI provider key is set. Only "run" needs one.', true);
  console.log(failed ? `\n${c.red}Something is broken. Reinstall with: npm install -g career-agents${c.reset}\n` : '\nEverything needed is in place.\n');
  if (failed) process.exitCode = 1;
}

function printHelp() {
  const features = readFeatures();
  const on = (name) => features[name] !== false;
  const section = (title, rows) => console.log(`\n  ${c.bold}-- ${title} --${c.reset}\n${rows.map(([usage, text]) => `  ${usage.padEnd(34)} ${text}`).join('\n')}`);
  console.log(`\n${c.bold}career-agents${c.reset} ${packageVersion}\n\nUsage: career-agents <command> [options]`);
  section('Agents', [
    ['search <keywords>', 'Find agents, workflows, companies and paths'], ['list [division]', 'Browse agents'], ['show <agent>', 'Print an agent prompt'],
    ['run <agent> [message]', 'Chat with an agent (needs an AI key or Ollama)'], ['use <agent> <tool>', 'Add an agent to Claude Code, Cursor, Codex and others'],
    ['launcher <agent> [platform]', 'Copy the prompt and open a chat app'], ['recommend', 'Suggest agents for your skills and target'], ['export <type> <id> [format]', 'Save prompts to a file']
  ]);
  if (on('resumeStudio')) section('AI Resume Studio', [
    ['resume <subcommand>', 'save, score, match, faang, build, templates'], ['review <file> [company]', 'What to change in a resume'], ['improve <file>', 'Weak bullets with better wording'],
    ['ats <file>', 'Every check with its score'], ['jobs <file>', 'Open jobs ranked by your resume']
  ]);
  if (on('githubAnalyzer') || on('linkedinAnalyzer')) section('Profile & Fit Analyzers', [
    ...(on('githubAnalyzer') ? [['github <username>', 'Check a GitHub profile'], ['github sync [repo] [resume]', 'Put your resume in a private repository']] : []),
    ...(on('linkedinAnalyzer') ? [['linkedin <file>', 'Check LinkedIn profile text']] : [])
  ]);
  if (on('mockInterview')) section('Prep & Interactive Coaching', [['mock <company> [mode]', 'Practise behavioral or technical questions'], ['roadmap <company>', '90-day preparation plan'], ['project <type> [folder]', 'Starter project that runs and passes its tests'], ['assess', 'Readiness for a role']]);
  section('Application Pipeline & Job Search', [
    ['pipeline search <keywords>', 'Search public job boards'], ['pipeline scan <company> [ats]', 'Open roles on a company career page'], ['pipeline check <url>', 'Is this posting still open?'],
    ['pipeline match <job>', 'Compare your resume with a posting'], ['pipeline tracker', 'Your applications'], ['pipeline add <company> <role>', 'Track an application'],
    ['pipeline due', 'Who to follow up with'], ['pipeline help', 'All pipeline commands']
  ]);
  section('Catalog and setup', [
    ['workflows [id]', 'Step-by-step workflows'], ['bundles', 'Groups of agents'], ['path [id]', 'Career paths'], ['company [id]', 'Company interview profiles'],
    ...(on('dashboard') ? [['dashboard', 'Your scores and applications']] : []), ['mcp', 'Start the MCP server'], ['doctor', 'Check the installation'], ['--version', 'Print the version']
  ]);
  console.log();
}

const studio = async (action, args) => {
  if (!requireFeature('resumeStudio')) return;
  const { options, positional } = parseArgs(args);
  return (await import('../packages/resume/studio.js')).runStudioCLI(action, positional[0], positional[1] || options.company || '');
};

async function main() {
  const [command, ...args] = process.argv.slice(2);
  switch (command) {
    case undefined: case 'help': case '--help': case '-h': return printHelp();
    case '--version': case '-v': case 'version': return console.log(packageVersion);
    case 'mcp': return (await import('../mcp/server.js')).startMcpServer();
    case 'list': return listAll(args);
    case 'search': return searchCatalog(args);
    case 'show': return showAgent(args);
    case 'run': return runAgent(args);
    case 'use': return useAgent(args);
    case 'launcher': return launch(args);
    case 'export': return exportPack(args);
    case 'workflows': return showWorkflows(args);
    case 'bundles': case 'bundle': return showBundles(args);
    case 'path': return showPath(args);
    case 'company': case 'companies': return showCompany(args);
    case 'graph': return showGraph();
    case 'recommend': return recommendAgents(args);
    case 'assess': return assess(args);
    case 'resume': return requireFeature('resumeStudio') && handleResume(args);
    case 'review': case 'score': case 'improve': case 'ats': return studio(command, args);
    case 'jobs': {
      if (!requireFeature('resumeStudio')) return;
      const { options, positional } = parseArgs(args);
      return (await import('../packages/resume/job-engine.js')).runJobMatchCLI(positional[0], options);
    }
    case 'github': return requireFeature('githubAnalyzer') && (await import('../packages/github/analyzer.js')).runGithubCLI(...args);
    case 'linkedin': {
      if (!requireFeature('linkedinAnalyzer')) return;
      const { options, positional } = parseArgs(args);
      return (await import('../packages/linkedin/analyzer.js')).runLinkedinCLI(positional[0], options);
    }
    case 'mock': return requireFeature('mockInterview') && (await import('../packages/interview/engine.js')).runMockInterview(args[0], args[1]);
    case 'roadmap': return (await import('../packages/core/roadmap.js')).runRoadmapCLI(args.join(' '));
    case 'project': return (await import('../packages/core/project-generator.js')).runProjectCLI(args[0], args[1]);
    case 'dashboard': return requireFeature('dashboard') && (await import('../packages/dashboard/dashboard.js')).displayDashboard();
    case 'pipeline': case 'job-pipeline': case 'ops': case 'career-ops':
      return (await import('../packages/pipeline/cli.js')).runCareerPipelineCLI(args[0], args.slice(1));
    case 'doctor': case 'diagnose': return doctor();
    case 'validate': return runPython('validate.py');
    case 'update': return runPython('generate-data.py');
    default: {
      const { loadPlugins } = await import('../packages/plugins/plugin-manager.js');
      const { commandsList } = await loadPlugins();
      if (Object.hasOwn(commandsList, command)) return commandsList[command].handler(args);
      fail(`Unknown command: ${command}`);
      console.error('Run "career-agents help" to see every command.');
    }
  }
}

main().catch((err) => fail(process.env.DEBUG ? err.stack : err.message));
