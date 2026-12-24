/** Compares a resume with the keywords a company's engineering postings tend to use. */
import { countMentions } from '../core/skills.js';
import { resumeToText } from './parse.js';
import { parseResumeFile } from './file-parser.js';
import { c, fail, scoreColor } from '../core/output.js';

const FAANG_RUBRICS = {
  google: {
    name: 'Google',
    keywords: ['algorithms', 'complexity', 'scalability', 'system design', 'data structures', 'mentorship', 'python', 'go', 'c++'],
    tips: [
      'Emphasize algorithmic optimizations and runtime complexity (Big-O analysis) in your bullets.',
      'Show evidence of leading projects or mentoring junior engineers (Googliness/leadership values).'
    ]
  },
  meta: {
    name: 'Meta',
    keywords: ['scale', 'performance', 'metrics', 'react', 'hack', 'c++', 'product engineering', 'latency'],
    tips: [
      'Focus on product engineering end-to-end impact. Highlight metrics related to active users or data volume.',
      'Detail frontend/backend scaling configurations and low-latency rendering pipeline work.'
    ]
  },
  amazon: {
    name: 'Amazon',
    keywords: ['ownership', 'leadership', 'metrics', 'customer obsession', 'aws', 'scaling', 'java', 'deliver results'],
    tips: [
      'Align project achievements with Leadership Principles (especially Bias for Action and Customer Obsession).',
      'Quantify results heavily. Use the STAR method to structure your bullet accomplishments.'
    ]
  },
  microsoft: {
    name: 'Microsoft',
    keywords: ['enterprise', 'azure', 'collaboration', 'c#', '.net', 'quality', 'security', 'cloud infrastructure'],
    tips: [
      'Demonstrate experience building secure, enterprise-grade distributed cloud systems.',
      'Highlight cross-team collaboration and alignment across product lines.'
    ]
  },
  openai: {
    name: 'OpenAI',
    keywords: ['machine learning', 'llm', 'gpt', 'pytorch', 'transformer', 'inference', 'fine-tuning', 'safety'],
    tips: [
      'Show depth in deep learning concepts, model fine-tuning, or cost-efficient inference pipeline construction.',
      'Mention evaluations, metrics, and safety checks built for model deployments.'
    ]
  },
  stripe: {
    name: 'Stripe',
    keywords: ['api design', 'payments', 'reliability', 'developer experience', 'integration', 'security', 'ruby', 'scalability'],
    tips: [
      'Highlight clean API engineering choices, documentation, and developer experience metrics.',
      'Detail system reliability engineering under high transaction volumes.'
    ]
  },
  atlassian: {
    name: 'Atlassian',
    keywords: ['collaboration', 'agile', 'scrum', 'integration', 'jira', 'java', 'javascript', 'teamwork'],
    tips: [
      'Emphasize teamwork, agile iterations, and open developer tool ecosystems.',
      'Focus heavily on values alignment (e.g. Open company, no bullshit; Build with heart and balance).'
    ]
  },
  databricks: {
    name: 'Databricks',
    keywords: ['spark', 'databricks', 'data lake', 'parquet', 'delta lake', 'scala', 'c++', 'query optimization', 'storage'],
    tips: [
      'Focus on database storage engine implementations, query compilation, or large-scale data lake orchestrations.',
      'Detail optimizations that directly reduced computational cluster spending.'
    ]
  },
  netflix: {
    name: 'Netflix',
    keywords: ['microservices', 'streaming', 'chaos engineering', 'freedom and responsibility', 'aws', 'java', 'resilience', 'latency'],
    tips: [
      'Show ownership of highly resilient microservices and auto-scaling cloud deployments.',
      'Highlight high-concurrency stream handling and active latency budget optimizations.'
    ]
  },
  uber: {
    name: 'Uber',
    keywords: ['real-time', 'routing', 'dispatch', 'cache', 'cassandra', 'go', 'java', 'distributed systems', 'high throughput'],
    tips: [
      'Focus on real-time event routing, transactional database concurrency, and distributed caching solutions.',
      'Highlight high throughput systems engineering and handling geo-spatial data clusters.'
    ]
  }
};

export const FAANG_COMPANIES = Object.keys(FAANG_RUBRICS);

export function evaluateFaangReadiness(resumeData, companyKey) {
  const id = String(companyKey || '').toLowerCase().trim();
  if (!Object.hasOwn(FAANG_RUBRICS, id)) return null;
  const rubric = FAANG_RUBRICS[id];
  const text = resumeToText(resumeData);
  const matchedKeywords = rubric.keywords.filter((keyword) => countMentions(text, keyword) > 0);
  return {
    companyName: rubric.name,
    readinessScore: Math.round((matchedKeywords.length / rubric.keywords.length) * 100),
    matchedKeywords,
    missingKeywords: rubric.keywords.filter((keyword) => !matchedKeywords.includes(keyword)),
    tips: rubric.tips
  };
}

export async function runFaangCLI(file, company) {
  if (!file || !company) return fail(`Usage: career-agents resume faang <resume-file> <company>\nCompanies: ${FAANG_COMPANIES.join(', ')}`);
  const result = evaluateFaangReadiness(await parseResumeFile(file), company);
  if (!result) return fail(`No profile for "${company}". Available: ${FAANG_COMPANIES.join(', ')}`);
  console.log(`\n${c.bold}${result.companyName}: ${scoreColor(result.readinessScore)}${result.readinessScore}% of the usual keywords${c.reset}\n`);
  console.log(`  Found:   ${result.matchedKeywords.join(', ') || 'none'}`);
  console.log(`  Missing: ${result.missingKeywords.join(', ') || 'none'}\n`);
  result.tips.forEach((tip) => console.log(`  - ${tip}`));
  console.log();
}
