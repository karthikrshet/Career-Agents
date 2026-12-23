/**
 * Skill lexicon and matcher used everywhere a resume is compared with a job: the CLI,
 * the MCP server, the web app and the browser extension. No Node APIs, so it also runs
 * in the browser.
 *
 * Each entry is [name, category, aliases, implied skills]. "Implies" means someone with
 * the skill necessarily has the other one (TypeScript implies JavaScript). It never links
 * alternatives: knowing React says nothing about Vue.
 */

const SKILLS = [
  // Languages
  ['JavaScript', 'language', ['javascript', 'es6', 'ecmascript', 'vanilla js']],
  ['TypeScript', 'language', ['typescript'], ['JavaScript']],
  ['Python', 'language', ['python', 'python3']],
  ['Java', 'language', ['java']],
  ['Kotlin', 'language', ['kotlin']],
  ['Swift', 'language', [/(?<![\w.])Swift(?!\w|ly)/, 'swiftui']],
  ['Go', 'language', ['golang', /(?<=^|[,;/|(•·:"]\s*|[-*]\s+|\b(?:in|with|using|and|or|know|knows|need|needs|require|requires|expert|write|writes|writing|learn|plus)\s)Go(?=\s*(?:$|[,;/|)."•·])|\s+(?:and|or|developer|developers|engineer|engineers|programming|language|microservices|services|service|backend|modules|code|for|experience|is)\b)/m]],
  ['Rust', 'language', [/(?<!\w)Rust(?!\w)/, 'rustlang']],
  ['C++', 'language', ['c++', 'cpp', /\bC\+\+\d\d\b/]],
  ['C#', 'language', ['c#', 'csharp', 'c sharp']],
  ['C', 'language', [/(?<=^|[,;/|(•"]\s*|[-*]\s+|\b(?:in|embedded|ansi)\s)C(?=\s*(?:$|[,;/|)"•])|\s+programming\b|\s+and\s+C\+\+)/m]],
  ['Ruby', 'language', ['ruby']],
  ['PHP', 'language', ['php']],
  ['Scala', 'language', ['scala']],
  ['R', 'language', ['rstudio', /(?<=^|[,;/|(•"]\s*|[-*]\s+|\bin\s)R(?=\s*(?:$|[,;/|)"•])|\s+(?:programming|language|studio)\b)/m]],
  ['Dart', 'language', [/(?<!\w)Dart(?!\w)/]],
  ['Elixir', 'language', ['elixir']],
  ['Bash', 'language', ['bash', 'shell scripting', 'shell script', 'shell scripts']],
  ['SQL', 'data', ['sql', 't-sql', 'pl/sql']],
  ['HTML', 'frontend', ['html', 'html5']],
  ['CSS', 'frontend', ['css', 'css3', 'sass', 'scss']],

  // Frontend
  ['React', 'frontend', ['react', 'react.js', 'reactjs'], ['JavaScript']],
  ['Next.js', 'frontend', ['next.js', 'nextjs'], ['React', 'JavaScript']],
  ['Vue.js', 'frontend', ['vue', 'vue.js', 'vuejs', 'nuxt', 'nuxt.js'], ['JavaScript']],
  ['Angular', 'frontend', ['angular', 'angularjs', 'angular.js'], ['JavaScript']],
  ['Svelte', 'frontend', ['svelte', 'sveltekit'], ['JavaScript']],
  ['Redux', 'frontend', ['redux', 'redux toolkit']],
  ['Zustand', 'frontend', ['zustand']],
  ['Tailwind CSS', 'frontend', ['tailwind', 'tailwindcss', 'tailwind css'], ['CSS']],
  ['Webpack', 'frontend', ['webpack']],
  ['Vite', 'frontend', ['vite']],
  ['Web Performance', 'frontend', ['web vitals', 'core web vitals', 'web performance', 'lighthouse']],
  ['Responsive Design', 'frontend', ['responsive design', 'responsive web']],
  ['Accessibility', 'frontend', ['accessibility', 'a11y', 'wcag']],
  ['React Native', 'mobile', ['react native'], ['React', 'JavaScript']],
  ['Flutter', 'mobile', ['flutter'], ['Dart']],
  ['Android', 'mobile', ['android', 'jetpack compose']],
  ['iOS', 'mobile', ['ios', 'uikit', 'xcode']],

  // Backend
  ['Node.js', 'backend', ['node', 'node.js', 'nodejs'], ['JavaScript']],
  ['Express', 'backend', ['express.js', 'expressjs', /(?<!\w)Express(?!\w|\s+(?:interest|your|their|ideas))/], ['Node.js', 'JavaScript']],
  ['NestJS', 'backend', ['nestjs', 'nest.js'], ['Node.js', 'TypeScript', 'JavaScript']],
  ['Django', 'backend', ['django'], ['Python']],
  ['Flask', 'backend', [/(?<!\w)Flask(?!\w)/, 'python flask'], ['Python']],
  ['FastAPI', 'backend', ['fastapi', 'fast api'], ['Python', 'REST APIs']],
  ['Spring', 'backend', ['spring boot', 'springboot', 'spring framework', 'java spring', /(?<!\w)Spring(?=\s*[,;/|)])/], ['Java']],
  ['Rails', 'backend', ['rails', 'ruby on rails'], ['Ruby']],
  ['Laravel', 'backend', ['laravel'], ['PHP']],
  ['.NET', 'backend', ['.net', 'asp.net', 'dotnet', '.net core'], []],
  ['GraphQL', 'backend', ['graphql', 'apollo']],
  ['REST APIs', 'backend', [/(?<!\w)REST(?!\w)/, 'restful', 'rest api', 'rest apis', 'restful api', 'restful apis']],
  ['API Design', 'backend', ['api design', 'api development', 'apis', 'api integration']],
  ['gRPC', 'backend', ['grpc', 'protobuf', 'protocol buffers']],
  ['WebSockets', 'backend', ['websocket', 'websockets', 'socket.io']],
  ['Microservices', 'architecture', ['microservice', 'microservices', 'service-oriented architecture']],
  ['Event-Driven Architecture', 'architecture', ['event-driven', 'event driven', 'event sourcing', 'cqrs']],
  ['System Design', 'architecture', ['system design', 'systems design', 'software architecture', 'architecture design', 'high-level design']],
  ['Distributed Systems', 'architecture', ['distributed system', 'distributed systems', 'distributed computing']],
  ['Scalability', 'architecture', ['scalability', 'scalable', 'high availability', 'high-availability']],
  ['Caching', 'architecture', ['caching', 'cache design', 'memcached']],
  ['Authentication', 'security', ['oauth', 'oauth2', 'openid connect', 'oidc', 'jwt', 'sso', 'saml']],

  // Data stores and messaging
  ['PostgreSQL', 'data', ['postgresql', 'postgres'], ['SQL']],
  ['MySQL', 'data', ['mysql', 'mariadb'], ['SQL']],
  ['SQL Server', 'data', ['sql server', 'mssql'], ['SQL']],
  ['Oracle Database', 'data', ['oracle database', 'oracle db', 'oracle sql'], ['SQL']],
  ['SQLite', 'data', ['sqlite'], ['SQL']],
  ['MongoDB', 'data', ['mongodb', 'mongo'], ['NoSQL']],
  ['DynamoDB', 'data', ['dynamodb'], ['NoSQL']],
  ['Cassandra', 'data', ['cassandra', 'scylladb'], ['NoSQL']],
  ['NoSQL', 'data', ['nosql', 'no-sql']],
  ['Redis', 'data', ['redis']],
  ['Elasticsearch', 'data', ['elasticsearch', 'elastic search', 'opensearch', 'elk stack']],
  ['Kafka', 'data', ['kafka', 'apache kafka']],
  ['RabbitMQ', 'data', ['rabbitmq']],
  ['Prisma', 'data', ['prisma']],

  // Cloud and operations
  ['AWS', 'cloud', ['aws', 'amazon web services', 'ec2', 'aws lambda', 'cloudformation']],
  ['GCP', 'cloud', ['gcp', 'google cloud', 'google cloud platform']],
  ['Azure', 'cloud', ['azure', 'microsoft azure']],
  ['Docker', 'cloud', ['docker', 'docker compose', 'containerization', 'containerisation']],
  ['Kubernetes', 'cloud', ['kubernetes', 'k8s', 'eks', 'gke', 'helm'], ['Docker']],
  ['Terraform', 'cloud', ['terraform', 'opentofu'], ['Infrastructure as Code']],
  ['Ansible', 'cloud', ['ansible'], ['Infrastructure as Code']],
  ['Infrastructure as Code', 'cloud', ['infrastructure as code', 'iac', 'pulumi']],
  ['CI/CD', 'cloud', ['ci/cd', 'ci cd', 'cicd', 'continuous integration', 'continuous delivery', 'continuous deployment']],
  ['GitHub Actions', 'cloud', ['github actions'], ['CI/CD', 'Git']],
  ['Jenkins', 'cloud', ['jenkins'], ['CI/CD']],
  ['GitLab CI', 'cloud', ['gitlab ci', 'gitlab-ci', 'gitlab ci/cd'], ['CI/CD', 'Git']],
  ['Linux', 'cloud', ['linux', 'unix', 'ubuntu']],
  ['Observability', 'cloud', ['observability', 'opentelemetry', 'monitoring', 'distributed tracing']],
  ['Prometheus', 'cloud', ['prometheus'], ['Observability']],
  ['Grafana', 'cloud', ['grafana'], ['Observability']],
  ['Datadog', 'cloud', ['datadog'], ['Observability']],
  ['Site Reliability', 'cloud', ['site reliability', 'sre', 'incident response', 'on-call']],
  ['Serverless', 'cloud', ['serverless', 'lambda functions', 'cloud functions', 'cloudflare workers']],
  ['Networking', 'cloud', ['vpc', 'tcp/ip', 'load balancing', 'load balancer', 'dns management']],

  // Data and machine learning
  ['Machine Learning', 'ai', ['machine learning', 'ml models', 'ml engineering', 'ml pipelines']],
  ['Deep Learning', 'ai', ['deep learning', 'neural network', 'neural networks'], ['Machine Learning']],
  ['PyTorch', 'ai', ['pytorch'], ['Deep Learning', 'Machine Learning', 'Python']],
  ['TensorFlow', 'ai', ['tensorflow', 'keras'], ['Deep Learning', 'Machine Learning', 'Python']],
  ['scikit-learn', 'ai', ['scikit-learn', 'sklearn', 'scikit learn'], ['Machine Learning', 'Python']],
  ['Hugging Face', 'ai', ['hugging face', 'huggingface', 'transformers library']],
  ['LLMs', 'ai', ['llm', 'llms', 'large language model', 'large language models', 'generative ai', 'genai', 'gen ai', 'gpt-4', 'claude api', 'openai api']],
  ['RAG', 'ai', ['retrieval augmented generation', 'retrieval-augmented generation', /(?<!\w)RAG(?!\w)/], ['LLMs']],
  ['LangChain', 'ai', ['langchain', 'langgraph', 'llamaindex'], ['LLMs']],
  ['AI Agents', 'ai', ['ai agent', 'ai agents', 'agentic', 'multi-agent', 'autonomous agents', 'llm agents', 'tool calling', 'function calling'], ['LLMs']],
  ['MCP', 'ai', ['model context protocol', /(?<!\w)MCP(?!\w)/]],
  ['Prompt Engineering', 'ai', ['prompt engineering', 'prompt design'], ['LLMs']],
  ['Fine-Tuning', 'ai', ['fine-tuning', 'fine tuning', 'finetuning', 'lora', 'rlhf']],
  ['LLM Evaluation', 'ai', ['llm evaluation', 'llm evals', 'model evaluation', /(?<!\w)evals(?!\w)/i]],
  ['Vector Databases', 'ai', ['vector database', 'vector databases', 'vector search', 'pinecone', 'weaviate', 'qdrant', 'pgvector', 'milvus', 'chroma', 'faiss']],
  ['NLP', 'ai', ['nlp', 'natural language processing']],
  ['Computer Vision', 'ai', ['computer vision', 'opencv', 'image recognition']],
  ['MLOps', 'ai', ['mlops', 'mlflow', 'kubeflow', 'sagemaker', 'vertex ai', 'model deployment', 'model serving']],
  ['Pandas', 'data', ['pandas'], ['Python']],
  ['NumPy', 'data', ['numpy'], ['Python']],
  ['Spark', 'data', ['apache spark', 'pyspark', /(?<!\w)Spark(?!\w|\s+(?:joy|interest))/]],
  ['Airflow', 'data', ['airflow', 'dagster', 'prefect']],
  ['dbt', 'data', [/(?<!\w)dbt(?!\w)/]],
  ['Snowflake', 'data', ['snowflake']],
  ['BigQuery', 'data', ['bigquery', 'big query']],
  ['Databricks', 'data', ['databricks']],
  ['ETL', 'data', ['etl', 'elt', 'data pipeline', 'data pipelines']],
  ['Data Warehousing', 'data', ['data warehouse', 'data warehousing', 'redshift', 'data modeling', 'data modelling']],
  ['Data Analysis', 'data', ['data analysis', 'data analytics', 'exploratory data analysis']],
  ['Data Visualization', 'data', ['data visualization', 'data visualisation', 'looker', 'matplotlib', 'd3.js']],
  ['Tableau', 'data', ['tableau'], ['Data Visualization']],
  ['Power BI', 'data', ['power bi', 'powerbi'], ['Data Visualization']],
  ['Statistics', 'data', ['statistics', 'statistical modeling', 'statistical analysis', 'hypothesis testing', 'regression analysis']],
  ['A/B Testing', 'data', ['a/b test', 'a/b tests', 'a/b testing', 'ab testing', 'experimentation']],
  ['Excel', 'business', [/(?<!\w)Excel(?!\w|\s+(?:in|at)\b)/, 'google sheets', 'vlookup', 'pivot tables']],

  // Fundamentals and practice
  ['Data Structures', 'fundamentals', ['data structure', 'data structures', 'dsa']],
  ['Algorithms', 'fundamentals', ['algorithm', 'algorithms', 'dsa', 'dynamic programming']],
  ['Object-Oriented Design', 'fundamentals', ['object oriented', 'object-oriented', 'oop', 'design patterns', 'solid principles']],
  ['Concurrency', 'fundamentals', ['concurrency', 'multithreading', 'multi-threading', 'parallel programming']],
  ['Performance Optimization', 'fundamentals', ['performance optimization', 'performance optimisation', 'performance tuning', 'query optimization', 'profiling']],
  ['Git', 'practice', ['git', 'version control', 'github', 'gitlab']],
  ['Unit Testing', 'practice', ['unit test', 'unit tests', 'unit testing', 'test-driven development', 'tdd', 'automated testing', 'integration testing', 'test coverage']],
  ['Jest', 'practice', ['jest', 'vitest'], ['Unit Testing']],
  ['Cypress', 'practice', ['cypress'], ['End-to-End Testing']],
  ['Playwright', 'practice', ['playwright'], ['End-to-End Testing']],
  ['Selenium', 'practice', ['selenium'], ['End-to-End Testing']],
  ['End-to-End Testing', 'practice', ['end-to-end testing', 'e2e testing', 'e2e tests', 'test automation', 'regression testing', 'qa automation']],
  ['Postman', 'practice', ['postman']],
  ['Agile', 'practice', ['agile', 'scrum', 'kanban', 'sprint planning']],
  ['Jira', 'practice', ['jira', 'confluence']],
  ['Code Review', 'practice', ['code review', 'code reviews', 'pull request reviews']],

  // Security
  ['Application Security', 'security', ['application security', 'appsec', 'owasp', 'secure coding']],
  ['Penetration Testing', 'security', ['penetration testing', 'pentesting', 'pen testing', 'burp suite', 'ethical hacking']],
  ['Threat Modeling', 'security', ['threat modeling', 'threat modelling']],
  ['SIEM', 'security', ['siem', 'splunk', 'security monitoring']],
  ['IAM', 'security', ['iam', 'identity and access management', 'access control', 'rbac']],
  ['Compliance', 'security', ['soc 2', 'soc2', 'iso 27001', 'gdpr', 'hipaa', 'pci dss', 'pci']],
  ['Cryptography', 'security', ['cryptography', 'encryption', 'public key infrastructure']],

  // Product, design and business
  ['Product Strategy', 'product', ['product strategy', 'product vision']],
  ['Roadmapping', 'product', ['roadmap', 'roadmaps', 'roadmapping', 'product roadmap']],
  ['User Research', 'product', ['user research', 'customer interviews', 'user interviews', 'usability testing', 'user testing']],
  ['Product Analytics', 'product', ['product analytics', 'mixpanel', 'amplitude', 'google analytics']],
  ['OKRs', 'product', ['okr', 'okrs', 'kpi', 'kpis']],
  ['User Stories', 'product', ['user story', 'user stories', 'product requirements', 'prd', 'prds', 'backlog']],
  ['Stakeholder Management', 'product', ['stakeholder management', 'stakeholders', 'cross-functional']],
  ['Go-To-Market', 'product', ['go-to-market', 'go to market', 'gtm']],
  ['Figma', 'design', ['figma']],
  ['Prototyping', 'design', ['prototyping', 'prototype', 'prototypes', 'wireframe', 'wireframes', 'wireframing']],
  ['Design Systems', 'design', ['design system', 'design systems']],
  ['Interaction Design', 'design', ['interaction design', 'ux design', 'ui design', 'ui/ux', 'user experience']],
  ['Information Architecture', 'design', ['information architecture']],
  ['Financial Modeling', 'business', ['financial modeling', 'financial modelling', 'valuation', 'dcf']],
  ['Forecasting', 'business', ['forecasting', 'budgeting', 'variance analysis']],
  ['SEO', 'marketing', ['seo', 'search engine optimization', 'search engine optimisation']],
  ['Paid Advertising', 'marketing', ['google ads', 'paid ads', 'paid media', 'facebook ads', 'meta ads', 'sem']],
  ['Content Marketing', 'marketing', ['content marketing', 'copywriting', 'content strategy']],
  ['Email Marketing', 'marketing', ['email marketing', 'mailchimp', 'hubspot', 'marketing automation']],
  ['Conversion Optimization', 'marketing', ['conversion rate optimization', 'cro', 'landing page optimization']],
  ['Lead Generation', 'marketing', ['lead generation', 'demand generation', 'outbound sales']],
  ['Salesforce', 'platform', ['salesforce', 'apex', 'visualforce', 'lwc', 'agentforce']],
  ['CRM', 'platform', ['crm']],

  // People
  ['Leadership', 'people', ['leadership', 'team lead', 'tech lead', 'people management', 'managed a team']],
  ['Mentoring', 'people', ['mentor', 'mentored', 'mentoring', 'mentorship', 'coaching']],
  ['Communication', 'people', ['communication skills', 'written communication', 'verbal communication', 'public speaking', 'technical writing', 'documentation']]
];

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function aliasSource(alias) {
  const body = escapeRegex(alias).replace(/\s+/g, '[\\s-]+');
  // Not inside a longer word or identifier, but still allowed at the end of a sentence.
  return `(?<![A-Za-z0-9_+#.]|\\w-)${body}(?![A-Za-z0-9_+#]|\\.[A-Za-z0-9])`;
}

const LEXICON = SKILLS.map(([name, category, aliases, implies = []]) => {
  const words = aliases.filter((alias) => typeof alias === 'string');
  const patterns = aliases.filter((alias) => alias instanceof RegExp);
  return {
    name,
    category,
    implies,
    aliases: words,
    regexes: [
      ...(words.length ? [new RegExp(words.sort((a, b) => b.length - a.length).map(aliasSource).join('|'), 'gi')] : []),
      ...patterns.map((pattern) => new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`))
    ]
  };
});

const BY_NAME = new Map(LEXICON.map((entry) => [entry.name.toLowerCase(), entry]));
const BY_ALIAS = new Map();
for (const entry of LEXICON) {
  BY_ALIAS.set(entry.name.toLowerCase(), entry.name);
  for (const alias of entry.aliases) if (!BY_ALIAS.has(alias)) BY_ALIAS.set(alias, entry.name);
}

export const SKILL_NAMES = LEXICON.map((entry) => entry.name);

/** The lexicon's name for a skill ("k8s" gives "Kubernetes"), or null when it is unknown. */
export function canonicalSkill(term) {
  return BY_ALIAS.get(String(term || '').toLowerCase().trim()) || null;
}

export function skillCategory(name) {
  return BY_NAME.get(String(name).toLowerCase())?.category || null;
}

/** All names a skill goes by, for search. */
export function skillAliases(term) {
  const name = canonicalSkill(term);
  if (!name) return [];
  return [name.toLowerCase(), ...BY_NAME.get(name.toLowerCase()).aliases];
}

/**
 * Finds the skills named in a text.
 * @param {string} text
 * @returns {{ name: string, category: string, count: number, index: number }[]} In order of first mention.
 */
export function detectSkills(text) {
  const source = String(text || '');
  const found = [];
  for (const entry of LEXICON) {
    let count = 0;
    let index = Infinity;
    for (const regex of entry.regexes) {
      regex.lastIndex = 0;
      for (const match of source.matchAll(regex)) {
        count++;
        index = Math.min(index, match.index);
      }
    }
    if (count > 0) found.push({ name: entry.name, category: entry.category, count, index });
  }
  return found.sort((a, b) => a.index - b.index);
}

/** Skill names in a text, plus everything those skills imply. */
export function skillSet(text) {
  const names = new Set();
  const add = (name) => {
    if (names.has(name)) return;
    names.add(name);
    BY_NAME.get(name.toLowerCase())?.implies.forEach(add);
  };
  detectSkills(text).forEach((skill) => add(skill.name));
  return names;
}

/** How often a term appears as a whole word, using the lexicon's aliases when it is a known skill. */
export function countMentions(text, term) {
  const name = canonicalSkill(term);
  const source = String(text || '');
  if (name) {
    return BY_NAME.get(name.toLowerCase()).regexes.reduce((sum, regex) => {
      regex.lastIndex = 0;
      return sum + [...source.matchAll(regex)].length;
    }, 0);
  }
  const clean = String(term || '').trim();
  return clean ? [...source.matchAll(new RegExp(aliasSource(clean), 'gi'))].length : 0;
}

const OPTIONAL_HEADING = /\b(nice[- ]to[- ]haves?|preferred|bonus( points)?|good to have|plus(es)?|desirable|would be (great|a plus)|optional)\b/i;
const REQUIRED_HEADING = /\b(requirements?|required|must[- ]haves?|qualifications?|minimum|what you('ll)? (need|bring)|you have|who you are|skills)\b/i;
const OTHER_HEADING = /\b(benefits|perks|about (us|the company|the team)|compensation|our values|why join|equal opportunity|how to apply|salary)\b/i;

function headingKind(line) {
  const text = line.replace(/[*_#:]/g, '').trim();
  if (text.length === 0 || text.length > 70 || /[.!?]$/.test(text) || /^[-•]/.test(line.trim())) return null;
  if (OPTIONAL_HEADING.test(text)) return 'preferred';
  if (REQUIRED_HEADING.test(text)) return 'required';
  if (OTHER_HEADING.test(text)) return 'other';
  return null;
}

/**
 * Reads a job description into skills, years of experience and requirement lines.
 * A skill is "preferred" only when every mention is in a nice-to-have section or line.
 */
export function parseJobDescription(text) {
  const source = String(text || '').replace(/\r\n?/g, '\n');
  const required = new Map();
  const preferred = new Map();
  const qualifications = [];
  let section = 'body';

  // Sentences are read one by one, so "Must know Go. Rust is a plus." keeps Go required.
  const lines = source.split('\n').flatMap((line) => (/^\s*[-•*]/.test(line) ? [line] : line.split(/(?<=[.;!?])\s+(?=[A-Z])/)));
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const heading = headingKind(line);
    if (heading) section = heading;
    if (section === 'other') continue;

    const optional = section === 'preferred' || OPTIONAL_HEADING.test(line);
    for (const skill of detectSkills(line)) {
      const target = optional ? preferred : required;
      target.set(skill.name, (target.get(skill.name) || 0) + skill.count);
    }
    if ((section === 'required' || section === 'preferred') && /^[-•*]\s*/.test(line)) {
      qualifications.push(line.replace(/^[-•*]\s*/, ''));
    }
  }
  required.forEach((_, name) => preferred.delete(name));

  const years = [...source.matchAll(/(\d{1,2})\s*(?:\+|(?:-|–|to)\s*\d{1,2})?\s*\+?\s*(?:years?|yrs?)(?=[^.\n]{0,60}(?:experience|exp\b|building|working|developing|software|industry))/gi)]
    .map((match) => Number(match[1]))
    .filter((value) => value > 0 && value <= 25);

  return {
    required: [...required.keys()],
    preferred: [...preferred.keys()],
    skills: [...required.keys(), ...preferred.keys()],
    minYears: years.length > 0 ? Math.max(...years) : null,
    qualifications,
    wordCount: source.split(/\s+/).filter(Boolean).length
  };
}
