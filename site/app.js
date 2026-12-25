import { analyzeResume } from '../packages/resume/analyze.js';
import { ROLE_SKILLS } from '../packages/resume/role-skills.js';
import { pdfToText } from '../packages/documents/pdf-text.js';
import { docxHtmlToText } from '../packages/documents/text.js';
import example from './example.txt';

const $ = (id) => document.getElementById(id);

/** Builds elements. Text always goes in as text, because it comes out of a stranger's file. */
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

let current = { text: example, name: '' };

// ---- The marked sheet -------------------------------------------------------------------------

const CIRCLE = 'M58 8 C28 6 8 28 9 56 C10 86 32 105 60 103 C88 101 105 80 103 54 C101 28 82 10 50 12';

function grade(score) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 112 112');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', CIRCLE);
  svg.append(path);
  return el('div', { className: 'grade' }, svg, el('b', { textContent: score }), el('span', { textContent: 'of 100' }));
}

const pen = (text, missing = false) => el('span', { className: missing ? 'pen missing' : 'pen', textContent: text });

function bulletItem(review) {
  if (!review.needsWork) return el('li', {}, review.original, el('span', { className: 'tick', textContent: '✓', title: 'Good' }));
  const remarks = review.issues.map((issue) => issue.message.replace(/\.$/, ''));
  const better = review.suggestion !== review.original;
  return el(
    'li', {},
    el('span', { className: 'mark', textContent: review.original }),
    pen(`${remarks.join('. ')}.`),
    better && pen(`Better: ${review.suggestion}`)
  );
}

function sheet(result) {
  const { resume, contact, sections } = result;
  const { header } = resume;
  const reviews = new Map(result.bullets.map((review) => [review.original, review]));
  const lost = ['email', 'phone', 'link'].filter((key) => !contact[key]);
  const names = { email: 'email address', phone: 'phone number', link: 'LinkedIn, GitHub or website' };
  const parts = [
    grade(result.overallScore),
    el('h3', { textContent: header.name || 'Your name?' }),
    el('p', { className: 'contact', textContent: [header.email, header.phone, header.linkedin, header.github, header.website].filter(Boolean).join('  |  ') })
  ];
  if (lost.length) parts.push(pen(`Where is your ${lost.map((key) => names[key]).join(', and your ')}?`, true));

  parts.push(sections.summary ? el('h4', { textContent: 'Summary' }) : pen('Two lines at the top: who are you, and which job do you want?', true));
  if (sections.summary) parts.push(el('p', { textContent: resume.summary }));

  const jobs = (title, items, head) => {
    if (!items.length) return;
    parts.push(el('h4', { textContent: title }));
    for (const item of items) {
      const [left, right] = head(item);
      parts.push(el('h5', {}, left || '', right ? el('span', { textContent: right }) : null));
      if (item.bullets?.length)
        parts.push(el('ul', {}, ...item.bullets.map((text) => bulletItem(reviews.get(String(text).replace(/^\s*[-*•▪◦‣●–]\s+/, '').trim()) ?? { original: text }))));
      else parts.push(pen('What did you do here? Two or three points, please.'));
    }
  };
  jobs('Experience', resume.experience, (job) => [[job.role, job.company].filter(Boolean).join(', '), job.duration]);
  jobs('Projects', resume.projects, (project) => [project.name || project.title, project.duration || (project.technologies ?? []).toString().replaceAll(',', ', ')]);
  if (!sections.experience && !sections.projects) parts.push(pen('I found no work and no projects. Is there a heading called “Experience” or “Projects”?', true));

  if (sections.skills) parts.push(el('h4', { textContent: 'Skills' }), el('p', { textContent: resume.skills.join(', ') }));
  else parts.push(pen('A “Skills” section with the names of your tools is missing.', true));

  if (sections.education) {
    parts.push(el('h4', { textContent: 'Education' }));
    for (const school of resume.education)
      parts.push(el('h5', {}, [school.degree, school.institution].filter(Boolean).join(', '), el('span', { textContent: school.duration || '' })));
  } else parts.push(pen('Education?', true));
  for (const [title, items] of [['Certifications', resume.certifications], ['Achievements', resume.achievements]])
    if (items.length) parts.push(el('h4', { textContent: title }), el('ul', {}, ...items.map((item) => el('li', { textContent: typeof item === 'string' ? item : Object.values(item).filter(Boolean).join(', ') }))));

  $('sheet').replaceChildren(...parts);
  $('sheet').classList.remove('fresh');
  void $('sheet').offsetWidth;
  $('sheet').classList.add('fresh');
}

function notes(result) {
  const { jobMatch } = result;
  const out = [];
  if (result.recommendations.length)
    out.push(el('h2', { textContent: 'Do this first' }), el('ol', {}, ...result.recommendations.slice(0, 5).map((item) => el('li', { textContent: item.message }))));
  else out.push(el('h2', { textContent: 'Nothing to correct' }), el('p', { textContent: 'Send it.' }));
  if ($('job').value.trim() && jobMatch?.score == null) out.push(el('h2', { textContent: 'The job posting' }), el('p', { textContent: 'I found no skill in it that I know. Paste the part with the requirements.' }));
  else {
    const title = jobMatch ? `Your resume shows ${jobMatch.score}% of what the job asks for` : `What ${result.targetRole.name} jobs often ask for`;
    const row = (name, skills) => skills.length > 0 && el('p', { className: 'skills' }, `${name}: `, el('b', { textContent: skills.join(', ') }));
    out.push(el('h2', { textContent: title }), ...[row('You have', result.matchedKeywords), row('Not on your resume', result.missingKeywords)].filter(Boolean));
  }
  $('notes').replaceChildren(...out);
}

function check() {
  const result = analyzeResume(current.text, { targetRole: $('role').value, jobDescription: $('job').value });
  sheet(result);
  notes(result);
  $('which').textContent = current.name ? `${current.name}, marked on your device` : 'An example. Choose your own resume, and this sheet is yours.';
}

function problem(message) {
  $('problem').hidden = !message;
  $('problem').textContent = message || '';
}

// ---- Reading files ------------------------------------------------------------------------------

async function readFile(file) {
  if (file.size > 10 * 1024 * 1024) throw new Error('This file is larger than 10 MB.');
  const type = file.name.split('.').pop().toLowerCase();
  if (type === 'pdf') {
    let text;
    try {
      text = await pdfToText(await import('unpdf'), await file.arrayBuffer());
    } catch (error) {
      throw new Error(/password/i.test(`${error.name} ${error.message}`) ? 'This PDF has a password. Save a copy without one.' : 'This PDF is damaged and cannot be read.');
    }
    if (!text) throw new Error('This PDF is a picture without text, so programs cannot read it either. Export it from Word or Google Docs again.');
    return text;
  }
  if (type === 'docx') {
    try {
      const { default: mammoth } = await import('mammoth');
      return docxHtmlToText((await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() })).value);
    } catch {
      throw new Error('This Word file is damaged and cannot be read.');
    }
  }
  if (['txt', 'md', 'markdown'].includes(type)) return (await file.text()).replace(/^\uFEFF/, '');
  throw new Error(type === 'doc' ? 'This is the old Word format. Save it as .docx or PDF.' : 'Choose a PDF, a Word file (.docx) or a text file.');
}

async function open(file) {
  if (!file) return;
  problem('');
  $('which').textContent = `Reading ${file.name}…`;
  try {
    const text = await readFile(file);
    if (!text.trim()) throw new Error('This file is empty.');
    current = { text, name: file.name };
    $('text').value = text;
  } catch (error) {
    problem(error.message);
  }
  check();
  if (matchMedia('(max-width: 960px)').matches && $('problem').hidden) $('sheet').scrollIntoView();
}

$('file').addEventListener('change', (event) => {
  void open(event.target.files[0]);
  event.target.value = '';
});
for (const name of ['dragover', 'dragleave', 'drop'])
  $('drop').addEventListener(name, (event) => {
    event.preventDefault();
    $('drop').classList.toggle('over', name === 'dragover');
    if (name === 'drop') void open(event.dataTransfer.files[0]);
  });
$('paste').addEventListener('click', () => {
  $('pasted').hidden = false;
  $('text').focus();
});

let timer;
const soon = () => {
  clearTimeout(timer);
  timer = setTimeout(check, 250);
};
$('text').addEventListener('input', () => {
  const text = $('text').value;
  current = text.trim() ? { text, name: 'Your text' } : { text: example, name: '' };
  soon();
});
$('job').addEventListener('input', soon);
$('role').append(...Object.entries(ROLE_SKILLS).map(([value, { name }]) => el('option', { value, textContent: name })));
$('role').value = 'backend-engineer';
$('role').addEventListener('change', check);
check();

// ---- Agents -------------------------------------------------------------------------------------

async function copy(button, text) {
  const before = button.dataset.label ?? button.textContent;
  button.dataset.label = before;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Select the text and copy it';
  }
  setTimeout(() => (button.textContent = before), 1800);
}

const SHOWN = 18;
let everything = false;
let prompt = '';

async function agents() {
  const response = await fetch('agents.json');
  if (!response.ok) throw new Error('missing');
  const { areas, agents: all } = await response.json();
  $('count').textContent = all.length;
  $('area').append(...areas.map(({ id, name, count }) => el('option', { value: id, textContent: `${name} (${count})` })));

  const draw = () => {
    const words = $('search').value.toLowerCase().split(/\s+/).filter(Boolean);
    const area = $('area').value;
    const hits = all
      .filter((agent) => !area || agent.area === area)
      .map((agent) => ({ agent, score: words.reduce((sum, word) => sum + (agent.name.toLowerCase().includes(word) ? 3 : agent.words.includes(word) ? 1 : -99), 0) }))
      .filter((hit) => hit.score >= 0)
      .sort((a, b) => b.score - a.score)
      .map((hit) => hit.agent);
    const some = everything || words.length || area ? hits : hits.slice(0, SHOWN);
    $('found').textContent = hits.length ? (some.length < hits.length ? '' : `${hits.length} found`) : 'None found. Try another word, for example “offer” or “resume”.';
    $('all').hidden = some.length === hits.length;
    $('all').textContent = `Show all ${hits.length}`;
    $('list').replaceChildren(...some.map((agent) => el('li', {}, el('button', { type: 'button', onclick: () => void show(agent) }, el('b', { textContent: agent.name }), el('span', { textContent: agent.about })))));
  };
  $('search').addEventListener('input', draw);
  $('area').addEventListener('change', draw);
  $('all').addEventListener('click', () => {
    everything = true;
    draw();
  });
  draw();
}

async function show(agent) {
  prompt = '';
  $('agent-name').textContent = agent.name;
  $('agent-about').textContent = agent.about;
  $('agent-text').textContent = 'Loading…';
  $('agent-copy').disabled = true;
  $('agent').showModal();
  try {
    const response = await fetch(`agents/${agent.id}.md`);
    if (!response.ok) throw new Error('missing');
    prompt = await response.text();
    $('agent-text').textContent = prompt;
    $('agent-copy').disabled = false;
  } catch {
    $('agent-text').textContent = 'This did not load. Check your connection, and open it again.';
  }
}
$('agent-copy').addEventListener('click', (event) => void copy(event.currentTarget, prompt));
$('agent').addEventListener('click', (event) => event.target === $('agent') && $('agent').close());

agents().catch(() => ($('found').textContent = 'The list did not load. Reload the page, please.'));

for (const row of document.querySelectorAll('#commands dd')) {
  const button = el('button', { type: 'button', className: 'button', textContent: 'Copy' });
  button.addEventListener('click', () => void copy(button, row.querySelector('code').textContent));
  row.append(button);
}
