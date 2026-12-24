/**
 * Turns resume text into structured data. Pure functions, shared by the CLI, the MCP
 * server and the web app. Anything that is not in the text stays empty.
 */
import { detectSkills } from '../core/skills.js';

const SECTIONS = [
  ['summary', /^(professional\s+|career\s+|executive\s+)?(summary|objective|profile|overview)$|^about(\s+me)?$/],
  ['experience', /^((work|professional|relevant|industry)\s+)?(experience|history)$|^employment(\s+history)?$|^(experience|internships?)(\s+(and|&)\s+\w+)?$/],
  ['projects', /^((personal|key|selected|academic|side|open[- ]source|notable)\s+)*projects?$|^open[- ]source(\s+contributions?)?$/],
  ['skills', /^((technical|core|key|professional)\s+)?(skills|competencies|technologies|expertise|tech\s+stack|tools)(\s+(and|&)\s+\w+)?$/],
  ['education', /^(education|academics?|academic\s+(background|qualifications?)|qualifications)(\s+(and|&)\s+\w+)?$/],
  ['certifications', /^(certifications?|certificates|licen[sc]es)(\s+(and|&)\s+\w+)?$|^courses$/],
  ['achievements', /^(achievements?|awards?|honou?rs?|accomplishments?|publications?)(\s+(and|&)\s+\w+)?$/],
  ['other', /^(languages|interests|hobbies|references|volunteer(ing)?(\s+experience)?|extracurricular.*|declaration|contact|personal\s+details)$/]
];

// "Skills  Python, Go" on one line, as tables come out of PDF files.
const INLINE_SKILLS = /^(?:\*\*)?(?:(?:technical|core|key|professional)\s+)?skills\b(?!\s+(?:used|gained|learn))[:*\s|–-]+(.+,.+)$/i;
const BULLET = /^\s*(?:[-*•▪◦‣●–]|\d+[.)])\s+/;
const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\\.?,?\\s*';
const DATE_POINT = `(?:${MONTH})?(?:\\d{1,2}/)?(?:19|20)\\d{2}`;
const DATE_RANGE = new RegExp(`(${DATE_POINT})\\s*(?:-|–|—|to|until)\\s*(${DATE_POINT}|present|current|now|ongoing)`, 'i');
const SINGLE_DATE = new RegExp(`\\(?(${DATE_POINT})\\)?`, 'i');

const TITLE = /\b(engineer|developer|manager|lead|intern|analyst|architect|designer|consultant|scientist|director|founder|officer|head|specialist|associate|administrator|assistant|trainee|researcher|programmer|tester|executive|coordinator|president|freelance)/i;

function sectionOf(line) {
  const markdown = /^#{1,6}\s/.test(line);
  const clean = line.replace(/^#{1,6}\s*/, '').replace(/[*_:]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!clean || clean.length > 45 || BULLET.test(line)) return null;
  const match = SECTIONS.find(([, pattern]) => pattern.test(clean));
  if (match) return match[0];
  // "# Jane Doe" is a title, not a section; "## Something Else" ends the current one.
  return markdown && /^##\s/.test(line) ? 'other' : null;
}

function takeDuration(line) {
  const range = line.match(DATE_RANGE);
  if (range) {
    return { duration: range[0].replace(/\s*(?:-|–|—)\s*/, ' - '), rest: line.replace(range[0], ' ') };
  }
  const single = line.match(SINGLE_DATE);
  if (single) return { duration: single[1], rest: line.replace(single[0], ' ') };
  return { duration: '', rest: line };
}

const tidy = (text) => text
  .replace(/^#{1,6}\s*/, '')
  .replace(/\*\*|__|`/g, '')
  .replace(/\(\s*\)/g, ' ')
  .replace(/^(role|position|title|company|degree|project)\s*:\s*/i, '')
  .replace(/\s+/g, ' ')
  .replace(/^[\s,|·•–—-]+|[\s,|·•–—-]+$/g, '')
  .trim();

const splitFields = (text) => text.split(/\s+[|·•–—-]\s+|\s*\|\s*|,\s+|\s{3,}/).map(tidy).filter(Boolean);

function parseHeadline(line, separator) {
  const { duration, rest } = takeDuration(line);
  const text = tidy(rest);
  const joined = text.match(separator);
  if (joined) {
    const [first, second = ''] = [text.slice(0, joined.index), text.slice(joined.index + joined[0].length)];
    const [name, ...extra] = splitFields(second);
    return { fields: [tidy(first), name || '', ...extra].filter((v, i) => v || i < 2), duration };
  }
  return { fields: splitFields(text), duration };
}

export function emptyResume() {
  return {
    header: { name: '', email: '', phone: '', linkedin: '', github: '', website: '' },
    summary: '',
    experience: [],
    projects: [],
    skills: [],
    education: [],
    certifications: [],
    achievements: []
  };
}

function readContact(text, header) {
  header.email ||= text.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)?.[0] || '';
  header.linkedin ||= text.match(/(?:https?:\/\/)?(?:[\w-]+\.)?linkedin\.com\/(?:in|pub)\/[^\s|,)]+/i)?.[0] || '';
  header.github ||= text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9-]+/i)?.[0] || '';
  const withoutUrls = text.replace(/\S*(?:https?:|www\.|\.com|\.dev|\.io|@)\S*/gi, ' ');
  header.phone ||= withoutUrls.match(/(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,5}\)[\s.-]?)?\d{2,5}(?:[\s.-]?\d{2,5}){1,4}/g)
    ?.find((value) => {
      const digits = value.replace(/\D/g, '').length;
      return digits >= 8 && digits <= 15 && !DATE_RANGE.test(value);
    })?.trim() || '';
  header.website ||= text.match(/https?:\/\/(?!(?:[\w-]+\.)?(?:linkedin|github)\.com)[^\s|,)]+/i)?.[0] || '';
}

/**
 * @param {string} text Plain text or Markdown.
 * @returns {object} See emptyResume().
 */
export function parseResumeText(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').split('\n').map((line) => line.trim());
  const resume = emptyResume();
  const headerLines = [];
  let section = 'header';
  let entry = null;

  for (let line of lines) {
    if (!line || /^[-=_*]{3,}$/.test(line)) continue;
    const inline = line.match(INLINE_SKILLS);
    if (inline) {
      section = 'skills';
      line = inline[1];
    }
    const next = inline ? null : sectionOf(line);
    if (next) {
      section = next;
      entry = null;
      continue;
    }
    const isBullet = BULLET.test(line);
    const content = line.replace(BULLET, '').trim();

    if (section === 'header') {
      headerLines.push(line);
    } else if (section === 'summary') {
      resume.summary = [resume.summary, tidy(content)].filter(Boolean).join(' ');
    } else if (section === 'skills') {
      const list = content.replace(/^[^:,]{2,40}:\s*/, '').replace(/\*\*/g, '');
      for (const skill of list.split(/[,|;•·]|\s{2,}/).map(tidy)) {
        if (skill && skill.length <= 40 && !resume.skills.some((known) => known.toLowerCase() === skill.toLowerCase())) {
          resume.skills.push(skill);
        }
      }
    } else if (section === 'experience') {
      if (isBullet) {
        if (!entry) resume.experience.push((entry = { role: '', company: '', location: '', duration: '', bullets: [] }));
        entry.bullets.push(content);
        continue;
      }
      const { fields, duration } = parseHeadline(line, /\s+(?:at|@)\s+/i);
      const continuesHeadline = entry && entry.bullets.length === 0 && (!entry.company || !entry.duration) && line.length < 120;
      if (continuesHeadline) {
        entry.duration ||= duration;
        const [first = '', second = ''] = fields;
        if (TITLE.test(first) && !TITLE.test(entry.role)) {
          // Company first, then the title.
          entry.location ||= entry.company;
          entry.company = entry.role;
          entry.role = first;
        } else if (!entry.company) {
          entry.company = first;
          entry.location ||= second;
        } else {
          entry.location ||= first;
        }
      } else if (entry && entry.bullets.length > 0 && !duration && (line.length > 70 || /^[a-z]/.test(line))) {
        // A wrapped bullet from a PDF.
        entry.bullets[entry.bullets.length - 1] += ` ${tidy(line)}`;
      } else {
        const [role = '', company = '', location = ''] = fields;
        entry = { role, company, location, duration, bullets: [] };
        resume.experience.push(entry);
      }
    } else if (section === 'projects') {
      if (isBullet && entry) {
        entry.bullets.push(content);
      } else if (entry && entry.bullets.length > 0 && (line.length > 70 || /^[a-z]/.test(line))) {
        entry.bullets[entry.bullets.length - 1] += ` ${tidy(line)}`;
      } else if (entry && entry.bullets.length === 0 && line.length > 60) {
        entry.bullets.push(tidy(line));
      } else {
        const [name, ...tech] = tidy(takeDuration(content).rest).split(/\s+[|–—]\s+|\s*\|\s*/);
        entry = { name: name || '', tech_stack: tech.join(', '), bullets: [] };
        resume.projects.push(entry);
      }
    } else if (section === 'education') {
      const { fields, duration } = parseHeadline(content, /\s+(?:from|at)\s+/i);
      const gpa = content.match(/\b(?:c?gpa|percentage)\s*[:\-]?\s*([\d.]+\s*%?(?:\s*\/\s*\d+)?)/i)?.[1]?.trim() || '';
      const detail = isBullet || (gpa && fields.length <= 1);
      if (entry && (detail || !entry.institution || !entry.duration)) {
        entry.gpa ||= gpa;
        entry.duration ||= duration;
        if (!detail && !entry.institution) entry.institution = fields[0] || '';
      } else {
        entry = { degree: fields[0] || '', institution: fields[1] || '', duration, gpa };
        resume.education.push(entry);
      }
    } else if (section === 'certifications' || section === 'achievements') {
      resume[section].push(tidy(content));
    }
  }

  readContact(headerLines.join('\n'), resume.header);
  if (!resume.header.email || !resume.header.linkedin || !resume.header.github) readContact(lines.join('\n'), resume.header);
  resume.header.name = headerLines
    .map(tidy)
    .find((line) => line.length <= 60 && /^[\p{L}][\p{L}\p{M}'’. -]*$/u.test(line) && line.split(/\s+/).length <= 5 && !/^(resume|curriculum vitae|cv)$/i.test(line)) || '';

  if (resume.skills.length === 0) {
    resume.skills = detectSkills(text).filter((skill) => skill.category !== 'people').map((skill) => skill.name);
  }
  return resume;
}

/** Makes sure every expected field exists, for resumes loaded from JSON. */
export function normalizeResume(data) {
  const base = emptyResume();
  if (!data || typeof data !== 'object') return base;
  const list = (value) => (Array.isArray(value) ? value : []);
  const string = (value) => (typeof value === 'string' ? value : value == null ? '' : String(value));
  const basics = data.header || data.basics || {};
  return {
    header: { ...base.header, ...Object.fromEntries(Object.entries(basics).filter(([, value]) => typeof value === 'string')) },
    summary: string(data.summary || basics.summary),
    experience: list(data.experience || data.work).map((job) => ({
      role: string(job?.role || job?.title || job?.position),
      company: string(job?.company || job?.name),
      location: string(job?.location),
      duration: string(job?.duration),
      bullets: list(job?.bullets || job?.highlights).map(string).filter(Boolean)
    })),
    projects: list(data.projects).map((project) => ({
      name: string(project?.name),
      tech_stack: Array.isArray(project?.tech_stack) ? project.tech_stack.join(', ') : string(project?.tech_stack),
      bullets: list(project?.bullets || project?.highlights).map(string).filter(Boolean)
    })),
    skills: list(data.skills).flatMap((skill) => (typeof skill === 'string' ? [skill] : [string(skill?.name), ...list(skill?.keywords).map(string)])).filter(Boolean),
    education: list(data.education).map((item) => ({
      degree: string(item?.degree || [item?.studyType, item?.area].filter(Boolean).join(' ')),
      institution: string(item?.institution),
      location: string(item?.location),
      duration: string(item?.duration),
      gpa: string(item?.gpa || item?.score)
    })),
    certifications: list(data.certifications).map((item) => (typeof item === 'string' ? item : string(item?.name))).filter(Boolean),
    achievements: list(data.achievements || data.awards).map((item) => (typeof item === 'string' ? item : string(item?.title))).filter(Boolean)
  };
}

/** The resume's content as plain text, without JSON keys that could be mistaken for skills. */
export function resumeToText(resume) {
  if (typeof resume === 'string') return resume;
  const data = normalizeResume(resume);
  return [
    data.header.name,
    data.summary,
    ...data.experience.flatMap((job) => [[job.role, job.company, job.duration].filter(Boolean).join(', '), ...job.bullets]),
    ...data.projects.flatMap((project) => [project.name, project.tech_stack, ...project.bullets]),
    data.skills.join(', '),
    ...data.education.map((item) => [item.degree, item.institution, item.duration].filter(Boolean).join(', ')),
    ...data.certifications,
    ...data.achievements
  ].filter(Boolean).join('\n');
}
