/** Interview preparation and local memory. */
import { averageInterviewScore, evaluateInterviewAnswer, loadCompanyInterviewQuestions } from '../../packages/interview/engine.js';
import { generateStarMatrix } from '../../packages/interview/star-generator.js';
import { InterviewCoach } from '../../packages/pipeline/interview-prep.js';
import { ApplicationTracker } from '../../packages/pipeline/tracker.js';
import { resolveDataPath } from '../../packages/core/data-dir.js';
import { parseJobDescription } from '../../packages/core/skills.js';
import { readData, searchAgents } from '../../packages/core/registry.js';
import { loadResume, resumeToText } from '../../packages/resume/file-parser.js';
import { READ_ONLY, parseJsonList, required, schema, text } from './shared.js';

const tracker = () => ApplicationTracker.load(resolveDataPath('pipeline-tracker.md')).entries;

export const interviewTools = [
  {
    name: 'interview_plan',
    title: 'Interview plan',
    description: 'Interview stages of a company and questions to practise, including one for each skill the job asks for.',
    annotations: READ_ONLY,
    inputSchema: schema({ company: text('Company'), role: text('Role'), jobDescription: text('Job description') }),
    run: ({ company = '', role = '', jobDescription = '' }) => {
      const track = company ? InterviewCoach.getCompanyTrack(company) : null;
      const skills = jobDescription ? parseJobDescription(jobDescription).required : track?.skills || [];
      return { company, role, track, ...(company && !track ? { note: `There is no profile for ${company}. Ask the recruiter for the stages.` } : {}), starQuestions: InterviewCoach.generateSTARBank(skills, role).questions };
    }
  },
  {
    name: 'mock_interview',
    title: 'Mock interview',
    description: 'Without qaPairs: questions for a company. With qaPairs: checks each answer for length, own actions, a result and a number. It does not judge technical correctness, so assess that yourself.',
    annotations: READ_ONLY,
    inputSchema: schema({ company: text('Company'), mode: { type: 'string', enum: ['behavioral', 'technical'], description: 'Default behavioral' }, qaPairs: { type: ['array', 'string'], description: 'List of { question, answer }' } }),
    run: ({ company = '', mode = 'behavioral', qaPairs }) => {
      if (qaPairs === undefined) return { company, mode, questions: loadCompanyInterviewQuestions(company || 'general', mode) };
      const answers = parseJsonList(qaPairs, 'qaPairs').map((item) => ({ question: String(item?.question || ''), ...evaluateInterviewAnswer(String(item?.answer || '')) }));
      return { company, mode, total_questions: answers.length, score: averageInterviewScore(answers), answers };
    }
  },
  {
    name: 'generate_star_bank',
    title: 'STAR story worksheets',
    description: 'One worksheet per company principle, starting from matching bullets of the saved resume. The candidate fills in the story.',
    annotations: READ_ONLY,
    inputSchema: schema({ company: text('Company'), role: text('Role') }),
    run: async ({ company = '', role = '' }) => generateStarMatrix(company, role, await loadResume())
  },
  {
    name: 'get_memory',
    title: 'What is saved',
    description: 'The resume and applications stored on this computer.',
    annotations: READ_ONLY,
    inputSchema: schema({}),
    run: async () => ({ resume: await loadResume(), applications: tracker() })
  },
  {
    name: 'search_memory',
    title: 'Search saved data and the catalog',
    description: 'Search the saved resume, tracked applications and the agent catalog.',
    aliases: ['search_knowledge_base'],
    annotations: READ_ONLY,
    inputSchema: schema({ query: required('What to look for') }, ['query']),
    run: async ({ query }) => {
      const words = query.toLowerCase().split(/\s+/).filter(Boolean);
      const hit = (value) => words.every((word) => value.toLowerCase().includes(word));
      const resume = await loadResume();
      const matches = [
        ...(resume ? resumeToText(resume).split('\n').filter(hit).slice(0, 10).map((line) => ({ source: 'resume', text: line })) : []),
        ...tracker().filter((entry) => hit(`${entry.company} ${entry.role} ${entry.status} ${entry.notes}`)).slice(0, 10).map((entry) => ({ source: 'applications', ...entry })),
        ...searchAgents(query, { limit: 8 }).map((agent) => ({ source: 'agents', id: agent.id, name: agent.name, text: agent.description })),
        ...readData('search-index.json').items.filter((item) => item.type !== 'agent' && hit(`${item.id} ${item.name} ${item.description}`)).slice(0, 8).map((item) => ({ source: item.type, id: item.id, name: item.name, text: item.description }))
      ];
      return { query, total_matches: matches.length, matches };
    }
  }
];
