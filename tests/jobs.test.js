import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeFetch } from './helpers.js';
import { checkPosting, htmlToText, listJobs, parseJobUrl, searchJobs } from '../packages/jobs/boards.js';

const day = 86_400_000;
const recent = new Date(Date.now() - 3 * day).toISOString();
const greenhouse = { jobs: [{ id: 7, title: 'Backend Engineer', location: { name: 'Bengaluru' }, absolute_url: 'https://boards.greenhouse.io/acme/jobs/7', first_published: recent, content: '&lt;p&gt;Know Go &amp;amp; Kafka&lt;/p&gt;&lt;ul&gt;&lt;li&gt;SQL&lt;/li&gt;&lt;/ul&gt;' }] };
const remotive = { jobs: [{ id: 1, title: 'Go Developer', company_name: 'Zed', url: 'https://remotive.com/1', candidate_required_location: 'Worldwide', publication_date: recent, tags: ['go'], salary: '', description: '<script>alert(1)</script><p>Go and Docker</p>' }] };
const arbeitnow = { data: [{ slug: 'x', title: 'Go Engineer', company_name: 'Y', url: 'javascript:alert(1)', location: 'Berlin', remote: false, created_at: Date.now() / 1000, tags: [], description: '' }, { slug: 'y', title: 'Baker', company_name: 'Y', url: 'https://a.test/y', location: 'Berlin', remote: false, created_at: 1, tags: [], description: '' }] };

test('normalises a Greenhouse board and leaves missing facts empty', async () => {
  const [job] = await listJobs('greenhouse', 'acme', { fetchImpl: fakeFetch([['https://boards-api.greenhouse.io/v1/boards/acme/', greenhouse]]) });
  assert.deepEqual([job.title, job.location, job.remote, job.salary, job.description], ['Backend Engineer', 'Bengaluru', null, null, 'Know Go & Kafka\n\n- SQL']);
});

test('reads Lever, Ashby and SmartRecruiters fields', async () => {
  const lever = await listJobs('lever', 'a', { fetchImpl: fakeFetch([[/lever/, [{ id: 'q', text: 'SRE', hostedUrl: 'https://jobs.lever.co/a/q', createdAt: Date.now(), categories: { location: 'Pune' }, workplaceType: 'remote', descriptionPlain: 'Linux' }]]]) });
  assert.deepEqual([lever[0].title, lever[0].remote, lever[0].location], ['SRE', true, 'Pune']);
  const ashby = await listJobs('ashby', 'a', { fetchImpl: fakeFetch([[/ashby/, { jobs: [{ id: 'z', title: 'PM', location: 'NYC', isRemote: false, jobUrl: 'https://jobs.ashbyhq.com/a/z', publishedAt: recent, compensation: { compensationTierSummary: '$100K – $120K' } }, { id: 'h', title: 'Hidden', isListed: false }] }]]) });
  assert.deepEqual([ashby.length, ashby[0].salary, ashby[0].remote], [1, '$100K – $120K', false]);
});

test('search survives a broken source, filters, and ranks by resume', async () => {
  const fetchImpl = fakeFetch([[/remotive/, remotive], [/arbeitnow/, arbeitnow], [/remoteok/, 'nope', 500], [/himalayas/, () => { throw new Error('offline'); }], [/greenhouse/, greenhouse]]);
  const result = await searchJobs({ query: 'go', boards: [{ source: 'greenhouse', board: 'acme' }], resumeText: 'Go, Docker', fetchImpl });
  assert.deepEqual(result.sources.map((source) => source.ok), [true, true, false, false, true]);
  assert.deepEqual(result.jobs.map((job) => job.title), ['Go Developer', 'Backend Engineer'], 'links that are not http(s) are dropped');
  assert.equal(result.jobs[0].match.score, 100);
  assert.ok(!result.jobs[0].description.includes('alert'));
  assert.equal((await searchJobs({ query: 'go', remote: true, feeds: ['remotive'], fetchImpl })).total, 1);
  assert.equal((await searchJobs({ query: 'go', location: 'Pune', feeds: ['arbeitnow'], fetchImpl })).total, 0);
});

test('rejects unknown sources and board names that could change the URL', async () => {
  await assert.rejects(listJobs('nope', 'x'), /Unknown job source/);
  await assert.rejects(listJobs('greenhouse', '../../x'), /not a valid/);
});

test('checks whether a posting is open', async () => {
  const fetchImpl = fakeFetch([[/greenhouse/, greenhouse]]);
  const open = await checkPosting('https://boards.greenhouse.io/acme/jobs/7', { fetchImpl });
  assert.deepEqual([open.status, open.ageDays], ['open', 3]);
  assert.equal((await checkPosting('https://job-boards.greenhouse.io/acme/jobs/99', { fetchImpl })).status, 'closed');
  assert.equal((await checkPosting('https://example.com/jobs/1', { fetchImpl })).status, 'unknown');
  assert.equal((await checkPosting('https://boards.greenhouse.io/acme/jobs/7', { fetchImpl: async () => { throw new Error(); } })).status, 'unknown');
});

test('recognises links of each board', () => {
  assert.deepEqual(parseJobUrl('https://jobs.lever.co/acme/id-1/apply'), { source: 'lever', board: 'acme', jobId: 'id-1' });
  assert.deepEqual(parseJobUrl('https://jobs.ashbyhq.com/Acme/2'), { source: 'ashby', board: 'Acme', jobId: '2' });
  assert.equal(parseJobUrl('https://evil.test/greenhouse.io/acme/jobs/7'), null);
  assert.equal(parseJobUrl('not a url'), null);
});

test('turns HTML into text', () => {
  assert.equal(htmlToText('<h2>Role</h2><ul><li>One</li><li>Two</li></ul><p>A &amp; B</p>'), 'Role\n\n- One\n- Two\nA & B');
});

test('the US feed is opt-in and keeps the employer link, dates and salary period', async () => {
  const posting = {
    id: 42, title: 'C++ Engineer', organization: 'Example', url: 'https://example.org/jobs/42',
    posted_at: recent, locations: [{ label: 'Austin, TX' }, { label: 'Denver, CO' }], remote: false,
    salary: { min: 40, max: 42, currency: 'USD', period: 'HOUR' }, description_text: 'C++ and SQL'
  };
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(String(url));
    return Response.json({ jobs: [posting] });
  };
  await searchJobs({ query: 'C++', fetchImpl });
  assert.ok(!calls.some((url) => url.includes('thejobsapi.com')));
  calls.length = 0;
  const [item] = await listJobs('thejobsapi', 'C++', { fetchImpl });
  assert.deepEqual(calls, ['https://api.thejobsapi.com/v1/demo/jobs?limit=100&title=C%2B%2B']);
  assert.equal(item.id, 'thejobsapi:42');
  assert.equal(item.company, 'Example');
  assert.equal(item.url, posting.url);
  assert.equal(item.postedAt, recent);
  assert.equal(item.location, 'Austin, TX, Denver, CO');
  assert.equal(item.remote, false);
  assert.equal(item.salary, 'USD 40 - 42 per hour');
});

test('the US feed distinguishes no matches from a missing jobs array', async () => {
  const read = (data) => listJobs('thejobsapi', '', { fetchImpl: async () => Response.json(data) });
  assert.deepEqual(await read({ jobs: [] }), []);
  await assert.rejects(read({}), { code: 'BAD_RESPONSE' });
});
