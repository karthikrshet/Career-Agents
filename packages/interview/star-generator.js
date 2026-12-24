/** STAR story worksheets. The stories have to be the candidate's own, so these are prompts. */
import { normalizeResume, resumeToText } from '../resume/parse.js';
import { pickHighlights } from '../pipeline/cover-letter.js';

const COMPANY_PRINCIPLES = {
  amazon: [
    { principle: 'Customer Obsession', focus: 'Working backwards from customer friction to architectural design' },
    { principle: 'Ownership', focus: 'Taking responsibility for cross-team legacy code debt and outages' },
    { principle: 'Bias for Action', focus: 'Executing calculated architectural changes under high ambiguity' },
    { principle: 'Dive Deep', focus: 'Root cause analysis of p99 latency spikes in production clusters' }
  ],
  google: [
    { principle: 'Googliness & Ambiguity', focus: 'Navigating undefined technical constraints and cross-team consensus' },
    { principle: 'Scale & Optimization', focus: 'Designing algorithms and data structures for 10M+ RPS workloads' },
    { principle: 'Technical Leadership', focus: 'Mentoring engineers and driving RFC design doc standards' }
  ],
  meta: [
    { principle: 'Move Fast', focus: 'Shipping high-impact features quickly while maintaining SLO stability' },
    { principle: 'Focus on Impact', focus: 'Prioritizing highest-leverage engineering bottlenecks first' },
    { principle: 'Be Open', focus: 'Conducting transparent postmortems and sharing architectural learnings' }
  ],
  stripe: [
    { principle: 'Users First', focus: 'Ensuring zero downtime for payment processing microservices' },
    { principle: 'Meticulous Craft', focus: 'Designing resilient API contracts with backwards compatibility' },
    { principle: 'Think Rigorously', focus: 'Benchmarking latency and network throughput before refactoring' }
  ]
};

const GENERAL = [
  { principle: 'Ownership', focus: 'A problem you fixed although it was not your job' },
  { principle: 'Disagreement', focus: 'A technical decision you argued against, and what was decided' },
  { principle: 'Failure', focus: 'Something you shipped that broke, and the lasting change you made' },
  { principle: 'Impact', focus: 'The work you are proudest of, and the number that shows why' }
];

/** One worksheet per principle. With a resume, each one starts from a matching bullet. */
export function generateStarMatrix(company = '', role = '', resume = null) {
  const id = String(company || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const known = Object.hasOwn(COMPANY_PRINCIPLES, id);
  const bullets = resume && resumeToText(resume).trim() ? pickHighlights(normalizeResume(resume), '', 6) : [];
  const scenarios = (known ? COMPANY_PRINCIPLES[id] : GENERAL).map((item, index) => ({
    id: `star-${id || 'general'}-${index + 1}`,
    principle: item.principle,
    focusArea: item.focus,
    startFrom: bullets[index]?.bullet || null,
    situation: 'Where were you, what was the system or team, and what was going wrong? Two sentences.',
    task: 'What were you personally responsible for, and by when?',
    action: 'What did you do first, what did you choose not to do, and why?',
    result: 'What changed, by how much, and how was it measured?'
  }));
  return {
    company,
    role,
    companySpecific: known,
    totalScenarios: scenarios.length,
    scenarios,
    prepChecklist: [
      'Use one real story per row, and say "I" for what you did yourself.',
      'Give one number in every result. If you never measured it, say what you saw instead.',
      'Practise a two-minute version, then be ready for ten minutes of questions on it.'
    ]
  };
}

export default { generateStarMatrix };
