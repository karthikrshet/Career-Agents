import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { RESUME, fakeFetch, useTemporaryHome } from './helpers.js';

useTemporaryHome();
const { fetchGithubProfile, parseGithubUsername, scoreGithubProfile } = await import('../packages/github/profile.js');
const { analyzeLinkedinText } = await import('../packages/linkedin/analyzer.js');
const { evaluateInterviewAnswer, averageInterviewScore, loadCompanyInterviewQuestions } = await import('../packages/interview/engine.js');
const { generateStarMatrix } = await import('../packages/interview/star-generator.js');
const { loadProfile, saveProfile, updateLocalProfileScore } = await import('../packages/dashboard/profile-manager.js');
const { calculateReadiness } = await import('../services/readiness.js');
const { parseResumeText } = await import('../packages/resume/parse.js');

const PUSHED = new Date().toISOString();
const repo = (name, extra = {}) => ({ name, full_name: `dev/${name}`, owner: { login: 'dev' }, fork: false, archived: false, html_url: `https://github.com/dev/${name}`, description: 'A useful tool', language: 'Go', stargazers_count: 3, forks_count: 1, open_issues_count: 0, pushed_at: PUSHED, created_at: '2020-01-01T00:00:00Z', license: { spdx_id: 'MIT' }, ...extra });
const user = { login: 'dev', name: 'Dev', bio: '', avatar_url: '', html_url: 'https://github.com/dev', followers: 2, following: 0, public_repos: 3, created_at: '2020-01-01T00:00:00Z' };

describe('GitHub', () => {
  test('reports what the API says and nothing else', async () => {
    const fetchImpl = fakeFetch([
      [/users\/dev$/, user], [/users\/dev\/repos/, [repo('one'), repo('two', { license: null, description: '' }), repo('copy', { fork: true, stargazers_count: 999 })]],
      [/community\/profile/, (url) => ({ files: { readme: url.includes('/one/') ? {} : null } })],
      [/workflows/, (url) => (url.includes('/one/') ? [{ name: 'ci.yml' }] : new Response('{}', { status: 404 }))]
    ]);
    const profile = await fetchGithubProfile('https://github.com/dev', { fetchImpl });
    assert.deepEqual([profile.stars, profile.ownRepos, profile.forkedRepos], [6, 2, 1], 'forks do not add stars');
    assert.deepEqual(profile.repos.map((item) => [item.name, item.checks.readme, item.checks.ci, item.checks.license]), [['one', true, true, 'MIT'], ['two', false, false, null]]);
    const rating = scoreGithubProfile(profile);
    assert.ok(rating.improvements.some((item) => item.includes('README to two')));
    assert.ok(rating.score > 0 && rating.score < 100);
  });

  test('fails instead of inventing a profile', async () => {
    const limited = fakeFetch([[/users/, {}, 403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1700000000' }]]);
    await assert.rejects(fetchGithubProfile('dev', { fetchImpl: limited }), { code: 'RATE_LIMITED' });
    await assert.rejects(fetchGithubProfile('dev', { fetchImpl: fakeFetch([[/users/, {}, 404]]) }), { code: 'NOT_FOUND' });
    await assert.rejects(fetchGithubProfile('../orgs/x'), { code: 'BAD_INPUT' });
  });

  test('accepts names, handles and links', () => {
    assert.deepEqual(['octocat', '@octocat', 'github.com/octocat/repo', 'a--b', '-a', ''].map(parseGithubUsername), ['octocat', 'octocat', 'octocat', '', '', '']);
  });
});

test('LinkedIn text is scored from its content', () => {
  const strong = analyzeLinkedinText(`Asha\nHeadline: Backend Engineer building payments with Go and PostgreSQL\nAbout\n${'I build payment systems. '.repeat(15)} Cut refunds from 9 days to 2 days. Reach me at a@b.co\nExperience\n${'Built services in Go for refunds. '.repeat(14)} 40% faster`, { targetRole: 'Backend Engineer' });
  const weak = analyzeLinkedinText('Looking for opportunities');
  assert.ok(strong.score > weak.score + 30);
  assert.ok(weak.headlineRewrites.every((line) => line.includes('[')), 'drafts leave gaps for facts');
});

test('interview answers are checked for structure', () => {
  assert.equal(evaluateInterviewAnswer('  ').score, 0);
  const good = evaluateInterviewAnswer(`${'The service was slow for every customer in the region. '.repeat(6)} I rebuilt the cache, which reduced latency by 40%.`);
  assert.deepEqual([good.score, averageInterviewScore([])], [100, 0]);
  assert.ok(loadCompanyInterviewQuestions('google', 'technical').every((question) => /[?.]$/.test(question)));
  assert.ok(loadCompanyInterviewQuestions('../../package').length > 0);
});

test('STAR worksheets are prompts that start from real bullets', () => {
  const bank = generateStarMatrix('amazon', 'SDE', parseResumeText(RESUME));
  assert.ok(bank.scenarios[0].startFrom.includes('refund service') || bank.scenarios[0].startFrom.includes('Reduced'));
  assert.ok(bank.scenarios.every((item) => !/\d+%/.test(item.result)));
  assert.equal(generateStarMatrix('unknown').companySpecific, false);
});

test('the overall score only averages checks that were run', () => {
  saveProfile({});
  assert.equal(loadProfile().overall_career_score, null);
  updateLocalProfileScore('resume_score', 80);
  assert.equal(updateLocalProfileScore('github_score', 60).overall_career_score, 70);
});

test('readiness needs evidence, and more evidence raises it', () => {
  const target = { company: 'stripe', role: 'backend-engineer' };
  assert.equal(calculateReadiness({}, target).readinessScore, null);
  const some = calculateReadiness({ skills: ['Go'] }, target).readinessScore;
  const more = calculateReadiness({ skills: ['Go', 'API Design', 'Distributed Systems', 'Database Architecture'] }, target).readinessScore;
  assert.ok(more > some);
});
