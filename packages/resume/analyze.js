/**
 * Rule-based resume analysis, shared by the CLI, the MCP server and the web app.
 * Scores come from counting what is in the resume. Suggestions never add facts: where a
 * number is missing they leave a [placeholder] for the candidate to fill in.
 */
import { trimEndMatching } from '../core/text.js';
import { canonicalSkill, countMentions, detectSkills, parseJobDescription, skillSet } from '../core/skills.js';
import { normalizeResume, parseResumeText, resumeToText } from './parse.js';
import { ROLE_SKILLS, roleFor } from './role-skills.js';

const STRONG_VERBS = new Set(('accelerated achieved adapted administered advised analyzed analysed architected audited authored automated ' +
  'balanced benchmarked boosted built championed coached co-founded cofounded closed coded collaborated completed composed conducted ' +
  'configured consolidated constructed containerized converted coordinated created cut debugged decreased defined delivered deployed ' +
  'designed developed devised diagnosed directed discovered documented doubled drove earned eliminated enabled engineered enhanced ' +
  'established evaluated executed expanded extended extracted facilitated fine-tuned fixed forecasted formulated founded generated ' +
  'grew guided halved hired identified implemented improved increased initiated instrumented integrated introduced investigated ' +
  'launched led leveraged lowered maintained managed mapped mentored merged migrated modeled modelled modernized monitored negotiated ' +
  'onboarded optimized optimised orchestrated organized overhauled oversaw owned partnered piloted pioneered planned ported presented ' +
  'prevented prioritized processed produced programmed prototyped published raised rebuilt reduced redesigned refactored released ' +
  'removed replaced researched resolved restructured revamped reviewed rewrote saved scaled scheduled secured shipped simplified ' +
  'solved spearheaded standardized started streamlined strengthened supervised taught tested trained transformed translated triaged ' +
  'tripled tuned unified updated upgraded validated visualized won wrote').split(' '));

const WEAK_OPENINGS = [
  /^(?:was |were |i was )?responsible for\s+/i,
  /^(?:was |were )?(?:tasked with|in charge of|involved in)\s+/i,
  /^(?:participated|assisted|helped)(?:\s+(?:in|with|to))?\s+/i,
  /^(?:worked)\s+(?:on|with|closely with)\s+/i,
  /^(?:duties|responsibilities)\s+includ(?:ed|ing)\s*:?\s*/i,
  /^(?:handled|dealt with|took care of|did|made|used|utilized|got|had)\s+/i
];

const IRREGULAR = {
  building: 'Built', writing: 'Wrote', leading: 'Led', making: 'Made', setting: 'Set', driving: 'Drove', teaching: 'Taught',
  cutting: 'Cut', growing: 'Grew', overseeing: 'Oversaw', giving: 'Gave', taking: 'Took', finding: 'Found', bringing: 'Brought',
  mapping: 'Mapped', shipping: 'Shipped', debugging: 'Debugged', programming: 'Programmed', running: 'Ran', planning: 'Planned', submitting: 'Submitted', controlling: 'Controlled', deploying: 'Deployed', keeping: 'Kept', selling: 'Sold'
};

function pastTense(gerund) {
  const irregular = IRREGULAR[gerund.toLowerCase()];
  if (irregular) return irregular;
  const word = `${gerund.slice(0, -3)}ed`; // managing: managed, testing: tested
  return word.charAt(0).toUpperCase() + word.slice(1);
}

const UNIT = String.raw`%|x\b|k\b|m\b|bn?\b|cr\b|lakh|crore|ms\b|sec|min|hour|day|week|month|user|customer|client|request|qps|rps|tps|gb|tb|people|engineer|developer|member|team|service|server|report|project|store|countr|cit|student|intern|order|transaction|record|row|page|test|ticket|line|star|download`;
const NUMBER = new RegExp(String.raw`(?:[$€£₹]\s?\d|\d[\d,.]*\s*(?:${UNIT})|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|\d[\d,.]*)\b)`, 'i');
/** 2024 is a year, also in "the 2024 project", but "2000 requests", "2000+" and "$2000" are results. */
const COUNTED = String.raw`%|(?:qps|rps|tps|ms|gb|tb|people)\b|(?:user|customer|client|request|engineer|developer|member|team|service|server|report|project|store|student|intern|order|transaction|record|row|page|test|ticket|line|star|download|second|minute|hour|day|week)s\b`;
const YEAR = new RegExp(String.raw`([$€£₹]\s?)?\b(?:19|20)\d{2}\b(?!\+|\s*(?:${COUNTED}))`, 'gi');

export const hasNumber = (text) => NUMBER.test(String(text).replace(YEAR, (match, currency) => (currency ? match : ' ')).replace(/\b(?:C\+\+\d\d|HTML5|CSS3|ES6|S3|EC2|K8s|OAuth ?2(?:\.0)?|HTTP\/\d|Python ?3|Web3|IPv[46]|B2[BC]|W3C|i18n|a11y|SOC ?2|Next\.js ?\d+|React ?\d+|Vue ?\d+|Java ?\d+|Node(?:\.js)? ?\d+)\b/gi, ' '));

export function startsWithStrongVerb(bullet) {
  const word = String(bullet).trim().split(/[\s,]+/)[0]?.toLowerCase().replace(/[^a-z-]/g, '') || '';
  return STRONG_VERBS.has(word);
}

/** Points out what weakens a bullet and suggests a wording that adds no new claims. */
export function reviewBullet(bullet) {
  const original = String(bullet || '').replace(/^\s*[-*•▪◦‣●–]\s+/, '').trim();
  const issues = [];
  let suggestion = original;

  const weak = WEAK_OPENINGS.find((pattern) => pattern.test(original));
  if (weak) {
    issues.push({ type: 'weak_opening', message: 'Opens with a duty instead of an action.' });
    const rest = original.replace(weak, '');
    const [first, ...others] = rest.split(/\s+/);
    suggestion = /^[a-z]{3,}ing$/i.test(first)
      ? `${pastTense(first)} ${others.join(' ')}`
      : `[Built / Improved / Fixed] ${rest}`;
  } else if (!startsWithStrongVerb(original)) {
    issues.push({ type: 'no_action_verb', message: 'Does not start with an action verb.' });
    suggestion = `[Built / Led / Improved] ${original}`;
  }
  if (!hasNumber(original)) {
    issues.push({ type: 'no_result', message: 'Has no number to show the size or result of the work.' });
    suggestion = `${trimEndMatching(suggestion, /[.;,\s]/)}, [result: how much faster, cheaper, larger or how many users]`;
  }
  const words = original.split(/\s+/).filter(Boolean).length;
  if (words < 6) issues.push({ type: 'too_short', message: 'Too short to show what you did and why it mattered.' });
  if (words > 40) issues.push({ type: 'too_long', message: 'Longer than 40 words. Split it or cut it.' });
  if (/\b(?:I|my|me|we|our)\b/.test(original)) issues.push({ type: 'pronoun', message: 'Drop "I", "my" and "we".' });

  return { original, issues, suggestion: suggestion.trim(), needsWork: issues.length > 0 };
}

const clamp = (value) => Math.max(0, Math.min(100, Math.round(value)));
const share = (part, whole) => (whole > 0 ? part / whole : 0);

/** Compares a resume with a job description. Required skills count twice as much as preferred ones. */
export function matchResumeToJob(resumeOrText, jobDescription) {
  const text = resumeToText(resumeOrText);
  const job = parseJobDescription(jobDescription);
  const have = skillSet(text);
  const direct = new Set(detectSkills(text).map((skill) => skill.name));

  const describe = (skill, required) => ({
    skill,
    required,
    matched: have.has(skill),
    // "Implied" means the resume shows it through another skill, e.g. NestJS for Node.js.
    evidence: direct.has(skill) ? 'stated' : have.has(skill) ? 'implied' : 'missing',
    mentionsInJob: countMentions(jobDescription, skill),
    mentionsInResume: countMentions(text, skill)
  });
  const skills = [...job.required.map((skill) => describe(skill, true)), ...job.preferred.map((skill) => describe(skill, false))];
  const weight = (item) => (item.required ? 2 : 1);
  const total = skills.reduce((sum, item) => sum + weight(item), 0);
  const covered = skills.reduce((sum, item) => sum + (item.matched ? weight(item) : 0), 0);

  return {
    // null, not a made-up number, when the posting names no skill we can recognise.
    score: total > 0 ? clamp((covered / total) * 100) : null,
    matched: skills.filter((item) => item.matched).map((item) => item.skill),
    missing: skills.filter((item) => !item.matched).map((item) => item.skill),
    missingRequired: skills.filter((item) => !item.matched && item.required).map((item) => item.skill),
    skills,
    minYears: job.minYears,
    qualifications: job.qualifications
  };
}

/**
 * @param {string|object} input Resume text or structured resume.
 * @param {{ targetRole?: string, jobDescription?: string }} [options]
 */
export function analyzeResume(input, { targetRole = '', jobDescription = '' } = {}) {
  const resume = typeof input === 'string' ? parseResumeText(input) : normalizeResume(input);
  const text = typeof input === 'string' ? input : resumeToText(resume);
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  const role = roleFor(targetRole);
  const recommendations = [];
  const recommend = (priority, message) => recommendations.push({ priority, message });

  // Contact and structure
  const contact = {
    name: Boolean(resume.header.name),
    email: Boolean(resume.header.email),
    phone: Boolean(resume.header.phone),
    link: Boolean(resume.header.linkedin || resume.header.github || resume.header.website)
  };
  const sections = {
    summary: resume.summary.length > 0,
    experience: resume.experience.length > 0,
    projects: resume.projects.length > 0,
    skills: resume.skills.length > 0,
    education: resume.education.length > 0
  };
  const contactScore = share(Object.values(contact).filter(Boolean).length, 4) * 100;
  const needed = ['summary', 'skills', 'education'].filter((name) => sections[name]).length + (sections.experience || sections.projects ? 2 : 0);
  const structureScore = share(needed, 5) * 100;
  if (!contact.email) recommend('high', 'Add your email address at the top.');
  if (!contact.phone) recommend('medium', 'Add a phone number at the top.');
  if (!contact.link) recommend('medium', 'Add your LinkedIn, GitHub or portfolio link.');
  if (!sections.experience && !sections.projects) recommend('high', 'Add an Experience or Projects section with bullet points.');
  if (!sections.skills) recommend('high', 'Add a Skills section that lists tools by name.');
  if (!sections.summary) recommend('low', 'Add a two-line summary that names the role you want.');
  if (!sections.education) recommend('low', 'Add an Education section.');

  // Bullets
  const bullets = [...resume.experience, ...resume.projects].flatMap((item) => item.bullets).map(reviewBullet);
  const withNumbers = bullets.filter((bullet) => !bullet.issues.some((issue) => issue.type === 'no_result')).length;
  const withVerbs = bullets.filter((bullet) => !bullet.issues.some((issue) => ['weak_opening', 'no_action_verb'].includes(issue.type))).length;
  const goodLength = bullets.filter((bullet) => !bullet.issues.some((issue) => ['too_short', 'too_long'].includes(issue.type))).length;
  const impactScore = bullets.length === 0 ? 0 : share(withNumbers, bullets.length) >= 0.6 ? 100 : (share(withNumbers, bullets.length) / 0.6) * 100;
  const writingScore = bullets.length === 0 ? 0 : (share(withVerbs, bullets.length) * 0.6 + share(goodLength, bullets.length) * 0.4) * 100;
  if (bullets.length > 0 && share(withNumbers, bullets.length) < 0.6) {
    recommend('high', `${withNumbers} of ${bullets.length} bullets show a number. Aim for at least ${Math.ceil(bullets.length * 0.6)}.`);
  }
  if (bullets.length > 0 && share(withVerbs, bullets.length) < 0.8) {
    recommend('medium', `${bullets.length - withVerbs} of ${bullets.length} bullets do not start with an action verb.`);
  }
  if ((sections.experience || sections.projects) && bullets.length < 4) recommend('high', 'Describe your work with at least four bullet points.');

  // Skills against the job description, or the usual skills for the role
  const jobMatch = jobDescription.trim() ? matchResumeToJob(text, jobDescription) : null;
  const have = skillSet(text);
  const expected = jobMatch?.score != null ? jobMatch.skills.map((item) => item.skill) : ROLE_SKILLS[role.id].skills;
  const matchedKeywords = expected.filter((skill) => have.has(skill));
  const missingKeywords = expected.filter((skill) => !have.has(skill));
  // Nobody needs every skill of a role, so 60% coverage of a general role list is full marks.
  const keywordScore = jobMatch?.score != null ? jobMatch.score : clamp((share(matchedKeywords.length, expected.length) / 0.6) * 100);
  if (missingKeywords.length > 0) {
    recommend(
      jobMatch?.missingRequired?.length ? 'high' : 'low',
      `${jobMatch?.score != null ? 'The job asks for' : `${role.name} postings often ask for`} ${missingKeywords.slice(0, 5).join(', ')}. Add the ones you have really used.`
    );
  }

  // Length
  const lengthScore = wordCount >= 250 && wordCount <= 900 ? 100 : wordCount < 250 ? (wordCount / 250) * 100 : Math.max(40, 100 - (wordCount - 900) / 10);
  if (wordCount < 250) recommend('medium', `Only ${wordCount} words. One full page is usually 350 to 600.`);
  if (wordCount > 900) recommend('medium', `${wordCount} words is long. Cut older or less relevant work.`);

  const categoryScores = {
    contact: clamp(contactScore),
    structure: clamp(structureScore),
    keywords: clamp(keywordScore),
    impact: clamp(impactScore),
    writing: clamp(writingScore),
    length: clamp(lengthScore)
  };
  const overallScore = clamp(
    categoryScores.keywords * 0.3 + categoryScores.impact * 0.25 + categoryScores.writing * 0.15 +
    categoryScores.structure * 0.15 + categoryScores.contact * 0.1 + categoryScores.length * 0.05
  );
  const rank = { high: 0, medium: 1, low: 2 };

  return {
    overallScore: wordCount === 0 ? 0 : overallScore,
    categoryScores,
    resume,
    wordCount,
    targetRole: role,
    contact,
    sections,
    skills: detectSkills(text).map((skill) => skill.name),
    matchedKeywords,
    missingKeywords,
    jobMatch,
    bullets,
    bulletStats: { total: bullets.length, withNumbers, withVerbs },
    weakBullets: bullets.filter((bullet) => bullet.needsWork),
    recommendations: recommendations.sort((a, b) => rank[a.priority] - rank[b.priority])
  };
}

/** How often each skill of a job description appears in the resume. */
export function keywordCoverage(resumeOrText, jobDescription) {
  const match = matchResumeToJob(resumeOrText, jobDescription);
  return {
    coveragePercent: match.score,
    matched: match.skills.filter((item) => item.matched),
    missing: match.skills.filter((item) => !item.matched)
  };
}

export { canonicalSkill, parseResumeText, normalizeResume, resumeToText };
