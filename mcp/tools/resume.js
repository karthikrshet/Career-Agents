/** Resume, LinkedIn and readiness tools. */
import { analyzeResume, matchResumeToJob } from '../../packages/resume/analyze.js';
import { evaluateFaangReadiness } from '../../packages/resume/faang.js';
import { generateKeywordHeatmap } from '../../packages/resume/heatmap.js';
import { readResumeText, saveResume } from '../../packages/resume/file-parser.js';
import { analyzeLinkedinText } from '../../packages/linkedin/analyzer.js';
import { buildRoadmap } from '../../packages/core/roadmap.js';
import { recommend } from '../../packages/core/recommender.js';
import { CoverLetterBuilder } from '../../packages/pipeline/cover-letter.js';
import { calculateReadiness } from '../../services/readiness.js';
import { READ_ONLY, ToolError, WRITES_LOCAL, required, resumeOrSaved, schema, text } from './shared.js';

const RESUME = text('Resume as text, Markdown or JSON. Leave out to use the saved resume.');
const placeholders = 'Fill every [placeholder] with a fact from the candidate. Never invent one.';

export const resumeTools = [
  {
    name: 'save_resume',
    title: 'Save a resume',
    description: 'Store a resume on this computer so the other tools can use it without being given it again.',
    aliases: ['upload_resume'],
    annotations: WRITES_LOCAL,
    inputSchema: schema({ content: required('Resume as text, Markdown or JSON'), filename: text('Original file name') }, ['content']),
    run: async ({ content, filename = '' }) => {
      if (/\.(pdf|docx)$/i.test(filename) && !/\s/.test(content.slice(0, 200))) {
        content = await readResumeText(Buffer.from(content, 'base64'), filename);
      }
      const { resume } = await resumeOrSaved(content);
      if (!resume.header.name && !resume.skills.length && !resume.experience.length) throw new ToolError('This does not look like a resume: no name, skills or experience were found.');
      saveResume(resume);
      return { saved: true, name: resume.header.name, skills: resume.skills, jobs: resume.experience.length, projects: resume.projects.length };
    }
  },
  {
    name: 'analyze_resume',
    title: 'Analyze a resume',
    description: 'Score a resume out of 100 and list what to change: contact details, structure, skills, action verbs, results and length. Optionally against a job description, role or company.',
    aliases: ['resume_score', 'resume_review'],
    annotations: READ_ONLY,
    inputSchema: schema({ resumeText: RESUME, targetRole: text('Role, for example "Backend Engineer"'), jobDescription: text('Job description to compare with'), company: text('google, meta, amazon, stripe and others') }),
    run: async ({ resumeText, targetRole, jobDescription, company }) => {
      const candidate = await resumeOrSaved(resumeText);
      const report = analyzeResume(candidate.isText ? candidate.text : candidate.resume, { targetRole, jobDescription });
      return {
        ats_score: report.overallScore,
        category_scores: report.categoryScores,
        found_keywords: report.matchedKeywords,
        missing_keywords: report.missingKeywords,
        skills: report.skills,
        recommendations: report.recommendations,
        weak_bullets: report.weakBullets.slice(0, 10).map((item) => ({ original: item.original, problems: item.issues.map((issue) => issue.message), suggestion: item.suggestion })),
        ...(company ? { company: evaluateFaangReadiness(report.resume, company) || { message: `There is no keyword profile for ${company}.` } } : {}),
        note: `The score follows this tool's own checks, not an employer's system. ${placeholders}`
      };
    }
  },
  {
    name: 'job_match',
    title: 'Match a resume with a job',
    description: 'Compare a resume with a job description: skills shown, implied and missing, with required skills counted double.',
    annotations: READ_ONLY,
    inputSchema: schema({ resume: RESUME, jobDescription: required('Full text of the job description') }, ['jobDescription']),
    run: async ({ resume, jobDescription }) => {
      const match = matchResumeToJob((await resumeOrSaved(resume)).text, jobDescription);
      return { match_score: match.score, strengths: match.matched, gaps: match.missing, missing_required: match.missingRequired, min_years: match.minYears, skills: match.skills, ...(match.score === null ? { note: 'The job description names no skill this tool recognises, so there is no score.' } : {}) };
    }
  },
  {
    name: 'resume_keyword_heatmap',
    title: 'Keyword coverage',
    description: 'How often each skill of a job description appears in a resume.',
    annotations: READ_ONLY,
    inputSchema: schema({ resumeText: RESUME, jobDescription: required('Full text of the job description') }, ['jobDescription']),
    run: async ({ resumeText, jobDescription }) => generateKeywordHeatmap((await resumeOrSaved(resumeText)).text, jobDescription)
  },
  {
    name: 'career_gap_analysis',
    title: 'Gap analysis',
    description: 'Compare a resume with the usual requirements of a company, a role or both.',
    aliases: ['career_assessment'],
    annotations: READ_ONLY,
    inputSchema: schema({ resume: RESUME, target_company: text('Company id or name'), target_role: text('Role, for example "AI Engineer"'), skills: { type: ['array', 'string'], items: { type: 'string' }, description: 'Extra skills that are not on the resume' } }),
    run: async ({ resume, target_company: company = '', target_role: role = '', skills = [], ...other }) => {
      // Older clients send company, role or five self-ratings from 1 to 3.
      const target = { company: company || other.company || '', role: role || other.role || '' };
      const ratings = ['roadmapScore', 'resumeScore', 'interviewScore', 'networkingScore', 'portfolioScore'].filter((name) => typeof other[name] === 'number');
      if (!target.company && !target.role && ratings.length) {
        const weakest = ratings.filter((name) => other[name] <= 2).sort((a, b) => other[a] - other[b]).map((name) => name.replace('Score', ''));
        return {
          career_score: Math.round((ratings.reduce((sum, name) => sum + Math.min(3, Math.max(1, other[name])), 0) / (ratings.length * 3)) * 100),
          basis: 'your own ratings',
          roadmap: weakest.length ? weakest.map((name) => ({ roadmap: 'Pick one role and write down its five main skills (career_path).', resume: 'Fix what analyze_resume lists.', interview: 'Do two mock interviews a week (mock_interview).', networking: 'Contact five people in your target role each week.', portfolio: 'Finish and publish one project that fits the role.' })[name]) : ['Apply, and track the replies with career_pipeline_track.']
        };
      }
      if (!target.company && !target.role) throw new ToolError('Give target_company, target_role or both.');
      const candidate = await resumeOrSaved(resume).catch((err) => {
        if (skills.length) return { resume: { skills: [] }, text: '' };
        throw err;
      });
      const result = calculateReadiness({ skills: [...candidate.resume.skills, ...[].concat(skills)], resumeText: candidate.text }, target);
      const missing = result.gaps.slice(0, 5);
      return {
        target,
        estimated_readiness: result.readinessScore,
        readinessScore: result.readinessScore,
        confidence: result.confidence,
        strengths: result.strengths,
        weaknesses: result.gaps,
        components: result.components,
        next_steps: missing.map((name) => `Show ${name}: a project, a course with a result, or work you have already done.`),
        recommended_agents: recommend({ skills: missing, company: target.company, role: target.role }).agents.map(({ item, reasons }) => ({ id: item.id, name: item.name, reasons }))
      };
    }
  },
  {
    name: 'career_action_plan',
    title: 'Preparation plan',
    description: 'A 90-day plan built from the company profile and, with a job description, the gaps in the resume.',
    aliases: ['roadmap'],
    annotations: READ_ONLY,
    inputSchema: schema({ resume: RESUME, targetRole: text('Target role'), targetCompany: text('Target company'), jobDescription: text('Job description, for a plan based on real gaps') }),
    run: async ({ resume, targetRole = '', targetCompany, company, jobDescription = '' }) => {
      const name = targetCompany || company || '';
      const candidate = jobDescription ? (await resumeOrSaved(resume)).resume : null;
      const plan = buildRoadmap(name, { resume: candidate, jobDescription });
      return { target_role: targetRole, target_company: plan.company, based_on: plan.basedOn, action_items: [...plan.plan30, ...plan.plan60, ...plan.plan90], days_1_to_30: plan.plan30, days_31_to_60: plan.plan60, days_61_to_90: plan.plan90, agents: plan.agents };
    }
  },
  {
    name: 'linkedin_review',
    title: 'Review a LinkedIn profile',
    description: 'Check pasted LinkedIn profile text: headline, About, Experience and skills for a role.',
    aliases: ['linkedin_profile_review'],
    annotations: READ_ONLY,
    inputSchema: schema({ profileText: required('Text copied from the LinkedIn profile'), targetRole: text('Role to optimise for') }, ['profileText']),
    run: ({ profileText, targetRole }) => {
      const report = analyzeLinkedinText(profileText, { targetRole });
      return { review_score: report.score, category_scores: report.categoryScores, suggestions: report.suggestions, headline_drafts: report.headlineRewrites, skills_found: report.matchedKeywords, skills_missing: report.missingKeywords, note: placeholders };
    }
  },
  {
    name: 'generate_cover_letter',
    title: 'Draft a cover letter',
    description: 'A cover letter that uses only facts from the resume. Missing facts are left as [placeholders].',
    annotations: READ_ONLY,
    inputSchema: schema({ resumeText: RESUME, jobDescription: required('Job description'), company: text('Company name'), role: text('Job title') }, ['jobDescription']),
    run: async ({ resumeText, jobDescription, company = '', role = '' }) => ({
      cover_letter: CoverLetterBuilder.generateCoverLetter({ candidate: (await resumeOrSaved(resumeText)).resume, jobDescription, companyName: company, jobTitle: role }),
      note: placeholders
    })
  }
];
