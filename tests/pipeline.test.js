import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { RESUME, useTemporaryHome } from './helpers.js';

const home = useTemporaryHome();
const { ApplicationTracker, CVBuilder, CoverLetterBuilder, DedupEngine, JDMatcher, OutreachGenerator, PipelineAnalytics, ReportGenerator } = await import('../packages/pipeline/index.js');
const { parseResumeText } = await import('../packages/resume/parse.js');
const resume = parseResumeText(RESUME);

describe('tracker', () => {
  test('refuses unknown statuses and keeps one row per application', () => {
    const tracker = new ApplicationTracker();
    assert.throws(() => tracker.addEntry({ company: 'A', role: 'B', status: 'maybe' }), /not a status/);
    assert.throws(() => tracker.addEntry({ company: 'A' }), /role/);
    tracker.addEntry({ company: 'A | B\nC', role: 'Dev', status: 'Interview', notes: 'x | y\nz' });
    const file = path.join(home, 't.md');
    tracker.save(file);
    const [entry, ...rest] = ApplicationTracker.load(file).entries;
    assert.deepEqual([entry.company, entry.status, entry.notes, rest.length], ['A - B C', 'interviewing', 'x - y z', 0]);
    assert.deepEqual(fs.readdirSync(home).filter((name) => name.endsWith('.tmp')), []);
  });

  test('does not treat a damaged file as empty', () => {
    const file = path.join(home, 'broken.json');
    fs.writeFileSync(file, '{');
    assert.throws(() => ApplicationTracker.load(file), /not valid JSON/);
  });

  test('merging duplicates keeps the furthest status', () => {
    const merged = DedupEngine.deduplicate([{ company: 'Acme Inc.', role: 'SDE', status: 'applied' }, { company: 'Acme', role: 'Software Engineer', status: 'offer' }, { company: 'Scale AI', role: 'SDE', status: 'applied' }, { company: 'Scale', role: 'SDE', status: 'applied' }]);
    assert.deepEqual(merged.map((entry) => entry.status), ['offer', 'applied', 'applied']);
  });
});

test('follow-ups and the digest use dates from the tracker', () => {
  const now = Date.parse('2026-12-24T00:00:00Z');
  const entries = [{ company: 'Old', role: 'A', status: 'applied', appliedDate: '2026-12-01' }, { company: 'New', role: 'B', status: 'applied', appliedDate: '2026-12-22' }, { company: 'Done', role: 'C', status: 'rejected', appliedDate: '2026-11-01' }];
  assert.deepEqual(PipelineAnalytics.followUpsDue(entries, { now }).map((entry) => [entry.company, entry.daysWaiting]), [['Old', 23]]);
  const digest = ReportGenerator.generateWeeklyDigest(entries, { now });
  assert.ok(digest.includes('Follow up with Old') && digest.includes('last 7 days: 1'));
});

describe('documents', () => {
  const hostile = { header: { name: '<img src=x onerror=alert(1)>', website: 'javascript:alert(1)' }, skills: ['C# & C'], experience: [{ role: 'Dev', company: '100% {Labs}_$', bullets: ['Saved ₹5 & 10%'] }] };

  test('HTML output is escaped', () => {
    const html = CVBuilder.generateHTML(hostile);
    assert.ok(!html.includes('<img') && html.includes('&lt;img'));
    assert.ok(!/href="javascript/i.test(html));
  });

  test('LaTeX output is escaped', () => {
    const tex = CVBuilder.generateLaTeX(hostile);
    assert.ok(tex.includes('100\\% \\{Labs\\}\\_\\$') && tex.includes('C\\# \\& C') && tex.includes('INR 5 \\& 10\\%'));
  });

  test('a cover letter holds resume facts and placeholders only', () => {
    const letter = CoverLetterBuilder.generateCoverLetter({ candidate: resume, companyName: 'Acme', jobTitle: 'Backend Engineer', jobDescription: 'Go and Kafka' });
    assert.ok(letter.includes('40k requests a day (Payly)') && letter.includes('[Why Acme'));
    assert.ok(CoverLetterBuilder.generateCoverLetter({}).includes('[Your name]'));
  });

  test('a LinkedIn note fits the limit', () => {
    const note = OutreachGenerator.generateLinkedInNote({ recipientName: 'R'.repeat(80), company: 'C'.repeat(80), role: 'X'.repeat(80), resume });
    assert.ok(note.length <= 300, String(note.length));
  });
});

test('the job report says what it does not know', () => {
  const report = JDMatcher.generateReport(resume, 'Requirements:\n- Go\n- Kubernetes', 'Acme', 'Backend Engineer');
  assert.ok(report.includes('**Skill match: 50%**') && report.includes('Kubernetes (required)') && report.includes('Not checked'));
  assert.ok(JDMatcher.generateReport(null, 'Go developer', 'Acme').includes('No resume was given'));
  assert.ok(JDMatcher.generateReport(resume, 'Go developer', 'Acme', '', { status: 'closed', reason: 'Gone.', ageDays: null }).includes('Closed: Gone.'));
});
