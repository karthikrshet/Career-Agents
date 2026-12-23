/** Skills commonly listed in postings for each role. Names match packages/core/skills.js. */
export const ROLE_SKILLS = {
  'software-engineer': { name: 'Software Engineer', skills: ['Data Structures', 'Algorithms', 'System Design', 'Git', 'SQL', 'REST APIs', 'Unit Testing', 'Docker', 'CI/CD', 'AWS', 'Object-Oriented Design', 'Linux'] },
  'frontend-engineer': { name: 'Frontend Engineer', skills: ['JavaScript', 'TypeScript', 'React', 'HTML', 'CSS', 'Next.js', 'Responsive Design', 'Accessibility', 'Web Performance', 'REST APIs', 'Unit Testing', 'Git'] },
  'backend-engineer': { name: 'Backend Engineer', skills: ['REST APIs', 'SQL', 'PostgreSQL', 'System Design', 'Microservices', 'Docker', 'Caching', 'Redis', 'Kafka', 'Unit Testing', 'CI/CD', 'AWS', 'Authentication'] },
  'fullstack-engineer': { name: 'Full Stack Engineer', skills: ['JavaScript', 'TypeScript', 'React', 'Node.js', 'SQL', 'REST APIs', 'HTML', 'CSS', 'Docker', 'Git', 'Unit Testing', 'CI/CD', 'AWS'] },
  'ai-engineer': { name: 'AI Engineer', skills: ['Python', 'LLMs', 'RAG', 'AI Agents', 'Prompt Engineering', 'Vector Databases', 'LLM Evaluation', 'Machine Learning', 'PyTorch', 'MLOps', 'REST APIs', 'Docker', 'SQL'] },
  'data-engineer': { name: 'Data Engineer', skills: ['Python', 'SQL', 'ETL', 'Spark', 'Airflow', 'Data Warehousing', 'Kafka', 'dbt', 'Snowflake', 'AWS', 'Docker', 'CI/CD'] },
  'data-scientist': { name: 'Data Scientist', skills: ['Python', 'SQL', 'Machine Learning', 'Statistics', 'Pandas', 'NumPy', 'scikit-learn', 'A/B Testing', 'Data Visualization', 'Data Analysis'] },
  'cloud-engineer': { name: 'Cloud / DevOps Engineer', skills: ['AWS', 'Docker', 'Kubernetes', 'Terraform', 'Infrastructure as Code', 'CI/CD', 'Linux', 'Bash', 'Observability', 'Networking', 'Site Reliability', 'Python'] },
  'cybersecurity-engineer': { name: 'Cybersecurity Engineer', skills: ['Application Security', 'Penetration Testing', 'Threat Modeling', 'SIEM', 'IAM', 'Networking', 'Compliance', 'Cryptography', 'Linux', 'Python'] },
  'mobile-engineer': { name: 'Mobile Engineer', skills: ['Swift', 'Kotlin', 'iOS', 'Android', 'React Native', 'Flutter', 'REST APIs', 'Unit Testing', 'Git', 'CI/CD'] },
  'qa-engineer': { name: 'QA & Automation Engineer', skills: ['End-to-End Testing', 'Unit Testing', 'Selenium', 'Playwright', 'Cypress', 'Postman', 'REST APIs', 'CI/CD', 'SQL', 'Jira', 'Git'] },
  'solutions-architect': { name: 'Solutions Architect', skills: ['System Design', 'AWS', 'Microservices', 'Scalability', 'Networking', 'IAM', 'Compliance', 'Stakeholder Management', 'REST APIs', 'Infrastructure as Code'] },
  'product-manager': { name: 'Product Manager', skills: ['Product Strategy', 'Roadmapping', 'User Research', 'Product Analytics', 'OKRs', 'User Stories', 'Stakeholder Management', 'A/B Testing', 'Agile', 'Go-To-Market', 'SQL'] },
  'ux-designer': { name: 'UX / UI Designer', skills: ['Figma', 'User Research', 'Prototyping', 'Design Systems', 'Interaction Design', 'Information Architecture', 'Accessibility', 'Responsive Design'] },
  'financial-analyst': { name: 'Financial / Business Analyst', skills: ['Financial Modeling', 'Forecasting', 'Excel', 'SQL', 'Data Analysis', 'Data Visualization', 'Statistics', 'Stakeholder Management'] },
  'marketing-manager': { name: 'Marketing & Growth', skills: ['SEO', 'Paid Advertising', 'Content Marketing', 'Email Marketing', 'Product Analytics', 'A/B Testing', 'Conversion Optimization', 'Lead Generation', 'CRM'] },
  'startup-founder': { name: 'Startup Founder', skills: ['Product Strategy', 'Go-To-Market', 'User Research', 'Leadership', 'Financial Modeling', 'Lead Generation', 'Product Analytics'] }
};

const HINTS = [
  [/\b(ai|ml|llm|machine learning|deep learning|genai|prompt)\b/i, 'ai-engineer'],
  [/\bdata (scientist|science|analyst)\b/i, 'data-scientist'],
  [/\b(data|analytics) engineer/i, 'data-engineer'],
  [/\bfull[- ]?stack\b/i, 'fullstack-engineer'],
  [/\bfront[- ]?end|\bui (engineer|developer)|\breact (engineer|developer)/i, 'frontend-engineer'],
  [/\bback[- ]?end\b/i, 'backend-engineer'],
  [/\b(devops|sre|site reliability|cloud|platform|infrastructure)\b/i, 'cloud-engineer'],
  [/\b(security|cyber|pentest)/i, 'cybersecurity-engineer'],
  [/\b(android|ios|mobile)\b/i, 'mobile-engineer'],
  [/\b(qa|test|sdet|quality)\b/i, 'qa-engineer'],
  [/\bsolutions? architect/i, 'solutions-architect'],
  [/\bproduct (manager|owner)|\btpm\b/i, 'product-manager'],
  [/\b(ux|ui|product) design/i, 'ux-designer'],
  [/\b(financ|business analyst|equity|accounting)/i, 'financial-analyst'],
  [/\b(marketing|growth|seo)\b/i, 'marketing-manager'],
  [/\b(founder|entrepreneur)\b/i, 'startup-founder']
];

/** Finds the closest role for an id or a job title. Falls back to software engineer. */
export function roleFor(value) {
  const text = String(value || '').trim();
  const id = text.toLowerCase().replace(/[\s_/]+/g, '-');
  if (ROLE_SKILLS[id]) return { id, name: ROLE_SKILLS[id].name };
  const hint = HINTS.find(([pattern]) => pattern.test(text));
  if (hint) return { id: hint[1], name: text };
  return { id: 'software-engineer', name: text || ROLE_SKILLS['software-engineer'].name };
}
