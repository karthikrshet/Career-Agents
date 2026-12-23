/** Checks LinkedIn profile text. Shared by the CLI, the MCP server and the web app. */
import { detectSkills } from '../core/skills.js';
import { hasNumber } from '../resume/analyze.js';
import { ROLE_SKILLS, roleFor } from '../resume/role-skills.js';

export const HEADLINE_LIMIT = 220;
export const ABOUT_LIMIT = 2600;

const HEADINGS = { headline: /^(headline|tagline)\b/i, about: /^(about|summary)\b/i, experience: /^experience\b/i, skills: /^(skills|top skills)\b/i, education: /^education\b/i };

/** Splits pasted profile text into sections. The first lines hold the name and headline. */
export function parseLinkedinText(text) {
  const sections = { headline: '', about: '', experience: '', skills: '', education: '' };
  const intro = [];
  let current = '';
  for (const line of String(text || '').split(/\r?\n/).map((item) => item.replace(/^#+\s*/, '').trim()).filter(Boolean)) {
    const heading = Object.keys(HEADINGS).find((name) => HEADINGS[name].test(line) && (line.length < 30 || /^[\w ]+:/.test(line)));
    if (heading) {
      current = heading;
      const inline = line.includes(':') ? line.slice(line.indexOf(':') + 1).trim() : '';
      if (inline) sections[current] = inline;
    } else if (current) {
      sections[current] = `${sections[current]}\n${line}`.trim();
    } else intro.push(line);
  }
  sections.headline ||= intro.find((line, index) => index > 0 && line.length > 10 && !/connections|followers|contact info/i.test(line)) || (intro.length === 1 && intro[0].split(' ').length > 4 ? intro[0] : '');
  return sections;
}

/** @returns {object} Scores counted from the text, with a reason for each lost point. */
export function analyzeLinkedinText(text, { targetRole = '' } = {}) {
  const sections = parseLinkedinText(text);
  const role = roleFor(targetRole);
  const wanted = ROLE_SKILLS[role.id].skills;
  const skills = detectSkills(text).map((skill) => skill.name);
  const matched = wanted.filter((skill) => skills.includes(skill));
  const suggestions = [];
  const check = (ok, points, message) => {
    if (!ok) suggestions.push(message);
    return ok ? points : 0;
  };

  const headlineSkills = detectSkills(sections.headline);
  const categories = {
    headline: check(sections.headline.length > 0, 30, 'No headline found. Paste it on a line that starts with "Headline:".') +
      check(sections.headline.length >= 40, 35, 'Make the headline longer: job title, main skills, and what you build.') +
      check(headlineSkills.length > 0, 35, 'Name one or two skills in the headline. Recruiters search by them.'),
    about: check(sections.about.length > 0, 25, 'Add an About section.') +
      check(sections.about.length >= 300, 25, 'Write at least 300 characters in About. LinkedIn allows 2,600.') +
      check(hasNumber(sections.about), 25, 'Put one measured result in About.') +
      check(/@|https?:|reach me|contact|email/i.test(sections.about), 25, 'End About with a way to contact you.'),
    experience: check(sections.experience.length > 0, 40, 'Add descriptions to your Experience entries.') +
      check(sections.experience.length >= 400, 30, 'Describe what you did in each role, not only the title.') +
      check(hasNumber(sections.experience), 30, 'Add numbers to your Experience entries.'),
    keywords: Math.min(100, Math.round((matched.length / wanted.length / 0.6) * 100))
  };
  if (matched.length < wanted.length * 0.6) {
    suggestions.push(`${role.name} searches often use ${wanted.filter((skill) => !skills.includes(skill)).slice(0, 5).join(', ')}. Add the ones you have used.`);
  }
  if (sections.headline.length > HEADLINE_LIMIT) suggestions.push(`The headline is ${sections.headline.length} characters. LinkedIn cuts it at ${HEADLINE_LIMIT}.`);

  const top = [...new Set([...matched, ...skills])].slice(0, 3);
  const title = targetRole || role.name;
  return {
    score: Math.round((categories.headline + categories.about + categories.experience + categories.keywords) / 4),
    categoryScores: categories,
    sections,
    matchedKeywords: skills,
    missingKeywords: wanted.filter((skill) => !skills.includes(skill)),
    suggestions,
    headlineRewrites: top.length
      ? [`${title} | ${top.join(', ')} | [what you build or the result you are known for]`, `${title} working with ${top.join(', ')}. [One measured result.]`]
      : [`${title} | [two or three main skills] | [what you build]`]
  };
}

export async function analyzeLinkedinProfile(filePath, options) {
  const { readFile } = await import('fs/promises');
  if (!filePath) throw new Error('No LinkedIn text file given.');
  let text;
  try {
    text = await readFile(filePath, 'utf8');
  } catch {
    throw new Error(`File not found: ${filePath}`);
  }
  if (!text.trim()) throw new Error('The file is empty.');
  return analyzeLinkedinText(text, options);
}

export async function runLinkedinCLI(filePath, options = {}) {
  const { c, fail, scoreColor } = await import('../core/output.js');
  if (!filePath) return fail('Usage: career-agents linkedin <profile-text-file> [--role <role>]\nCopy the text of your LinkedIn page into a .txt file first.');
  const report = await analyzeLinkedinProfile(filePath, { targetRole: options.role });
  console.log(`\n${c.bold}LinkedIn profile: ${scoreColor(report.score)}${report.score} / 100${c.reset}\n`);
  for (const [name, score] of Object.entries(report.categoryScores)) console.log(`  ${name.padEnd(11)} ${score}`);
  console.log(`\n${c.bold}What to change${c.reset}`);
  report.suggestions.forEach((item) => console.log(`  - ${item}`));
  console.log(`\n${c.bold}Headline drafts${c.reset} (fill the [placeholders])`);
  report.headlineRewrites.forEach((item) => console.log(`  - ${item}`));
  console.log(`\nSkills found: ${report.matchedKeywords.join(', ') || 'none'}\n`);
  const { updateLocalProfileScore } = await import('../dashboard/profile-manager.js');
  updateLocalProfileScore('linkedin_score', report.score);
}
