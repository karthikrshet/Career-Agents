import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { RESUME, useTemporaryHome } from './helpers.js';

const home = useTemporaryHome();
const { detectSkills, parseJobDescription, skillSet } = await import('../packages/core/skills.js');
const { analyzeResume, hasNumber, matchResumeToJob, reviewBullet } = await import('../packages/resume/analyze.js');
const { normalizeResume, parseResumeText } = await import('../packages/resume/parse.js');
const { evaluateFaangReadiness } = await import('../packages/resume/faang.js');
const { loadResume, parseResumeFile, saveResume } = await import('../packages/resume/file-parser.js');
const { analyzeResumeStudio } = await import('../packages/resume/studio.js');

const names = (text) => detectSkills(text).map((skill) => skill.name);

describe('skills', () => {
  test('tells similar words apart', () => {
    assert.deepEqual(names('Skills: Go, Java, C++, C#, .NET, R, Node.js'), ['Go', 'Java', 'C++', 'C#', '.NET', 'R', 'Node.js']);
    assert.deepEqual(names('Go ahead and express interest. We trust Google, excel at work and spark joy. JavaScript'), ['JavaScript']);
    assert.ok(!names('distributed algorithms').includes('Go'));
  });

  test('implies only what must be true', () => {
    assert.ok(skillSet('NestJS').has('JavaScript'));
    assert.ok(!skillSet('React').has('Vue.js'));
  });

  test('separates required from optional skills', () => {
    const job = parseJobDescription('We need 5+ years of experience with Go.\nRequirements:\n- PostgreSQL\nNice to have:\n- Rust\nBenefits:\n- Python course');
    assert.deepEqual([job.required, job.preferred, job.minYears], [['Go', 'PostgreSQL'], ['Rust'], 5]);
    assert.deepEqual(parseJobDescription('Must know Go. Nice to have: Kafka').required, ['Go']);
  });
});

describe('numbers', () => {
  test('tells a result from a year', () => {
    for (const text of ['handled 2000 requests a minute', 'grew to 2000+ sellers', 'saved $2000 a month', 'saved \u20b9 2050 each', 'for 2000 users', 'cut load time by 40%']) assert.ok(hasNumber(text), text);
    for (const text of ['Built in 2024', 'Won the 2024 project award', 'Worked from 2023 to 2025 on tests', 'Moved a Python 3 app in 2022']) assert.ok(!hasNumber(text), text);
  });
});

describe('parser', () => {
  test('reads each section and leaves unknown fields empty', () => {
    const resume = parseResumeText(RESUME);
    assert.equal(resume.header.name, 'Asha Rao');
    assert.equal(resume.header.phone, '+91 98765 43210');
    assert.deepEqual(resume.experience.map((job) => [job.role, job.company, job.duration, job.bullets.length]), [['Backend Engineer', 'Payly', 'Jan 2022 - Present', 2], ['Software Intern', 'Initech', '2021 - 2022', 1]]);
    assert.deepEqual([resume.projects[0].name, resume.projects[0].tech_stack], ['Ledger', 'Go, Kafka']);
    assert.deepEqual([resume.education[0].degree, resume.education[0].institution], ['B.Tech Computer Science', 'VTU']);
    const empty = parseResumeText('hello');
    assert.deepEqual([empty.header.email, empty.experience], ['', []]);
  });

  test('understands a company line before the title', () => {
    const [job] = parseResumeText('Experience\nGlobex | Bengaluru\nSenior Engineer   Jan 2018 - Dec 2019\n- Built search').experience;
    assert.deepEqual([job.role, job.company, job.location, job.duration], ['Senior Engineer', 'Globex', 'Bengaluru', 'Jan 2018 - Dec 2019']);
  });

  test('accepts the JSON Resume format and odd values', () => {
    const resume = normalizeResume({ basics: { name: 'A' }, work: [{ position: 'Dev', name: 'Co', highlights: ['x', null] }], skills: [{ name: 'Go', keywords: ['gRPC'] }], projects: 5 });
    assert.deepEqual([resume.header.name, resume.experience[0].company, resume.skills, resume.projects], ['A', 'Co', ['Go', 'gRPC'], []]);
  });
});

describe('analysis', () => {
  test('never adds a number to a suggestion', () => {
    for (const bullet of ['Worked on dashboards', 'Responsible for managing releases', 'Fixed bugs']) {
      const { suggestion, issues } = reviewBullet(bullet);
      assert.ok(!/\d/.test(suggestion), suggestion);
      assert.ok(suggestion.includes('[result'));
      assert.ok(issues.length > 0);
    }
    assert.match(reviewBullet('Responsible for managing releases').suggestion, /^Managed releases/);
  });

  test('does not count years and versions as results', () => {
    assert.ok(!hasNumber('Used HTML5 and Java 17 in 2024'));
    assert.ok(hasNumber('Cut latency by 40%'));
  });

  test('scores a better resume higher', () => {
    const weak = analyzeResume('Bob\nlooking for a job').overallScore;
    const strong = analyzeResume(RESUME, { targetRole: 'backend-engineer' }).overallScore;
    assert.ok(strong > weak + 30, `${strong} vs ${weak}`);
    assert.equal(analyzeResume('').overallScore, 0);
  });

  test('counts required skills twice, and gives no score without skills', () => {
    const match = matchResumeToJob(RESUME, 'Requirements:\n- Go\n- Kubernetes\nNice to have:\n- Docker');
    assert.equal(match.score, 60);
    assert.deepEqual(match.missingRequired, ['Kubernetes']);
    assert.equal(matchResumeToJob(RESUME, 'A friendly person').score, null);
  });

  test('company keywords match whole words', () => {
    const google = evaluateFaangReadiness({ skills: ['Python'], summary: 'Distributed algorithms.' }, 'google');
    assert.ok(google.matchedKeywords.includes('algorithms') && google.missingKeywords.includes('go'));
    assert.equal(evaluateFaangReadiness({}, 'constructor'), null);
  });
});

describe('files', () => {
  test('reads, saves and reports on a resume', async () => {
    const file = path.join(home, 'resume.md');
    fs.writeFileSync(file, RESUME);
    assert.equal(await loadResume(), null);
    saveResume(await parseResumeFile(file));
    assert.equal((await loadResume()).header.email, 'asha@example.com');
    const report = await analyzeResumeStudio(file, 'stripe');
    assert.equal(report.companyOptimizations[0].company, 'Stripe');
    assert.ok(report.files.markdown.startsWith(home), 'reports are written to the data folder');
  });

  test('reads DOCX and PDF files it wrote', async () => {
    const { resumeToDocx } = await import('../packages/documents/docx.js');
    const { resumeToPdf } = await import('../packages/documents/pdf.js');
    const resume = parseResumeText(RESUME);
    fs.writeFileSync(path.join(home, 'a.docx'), await resumeToDocx(await import('docx'), resume));
    const long = { ...resume, experience: Array.from({ length: 12 }, () => resume.experience[0]) };
    const pdf = await resumeToPdf(await import('pdf-lib'), long);
    assert.ok(pdf.pages >= 2, 'long resumes continue on a second page');
    fs.writeFileSync(path.join(home, 'a.pdf'), pdf.bytes);
    assert.equal((await parseResumeFile(path.join(home, 'a.docx'))).experience[0].company, 'Payly');
    const read = await parseResumeFile(path.join(home, 'a.pdf'));
    assert.deepEqual([read.header.name, read.experience.length], ['Asha Rao', 12]);
  });

  test('explains what is wrong with a file', async () => {
    fs.writeFileSync(path.join(home, 'bad.json'), '{');
    await assert.rejects(parseResumeFile(path.join(home, 'bad.json')), /not valid/);
    await assert.rejects(parseResumeFile(path.join(home, 'none.md')), /File not found/);
    await assert.rejects(parseResumeFile('http://example.com/a.pdf'), /https/);
    fs.writeFileSync(path.join(home, 'a.exe'), 'x');
    await assert.rejects(parseResumeFile(path.join(home, 'a.exe')), /Unsupported/);
  });
});
