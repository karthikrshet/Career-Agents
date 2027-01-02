<!-- Written by scripts/generate-data.py. Change the template there, then run: npm run generate -->

<p align="center"><img src="./branding/logo.svg" width="72" height="72" alt=""></p>

<h1 align="center">Career Agents</h1>

<p align="center">Open source tools and 167 specialist AI agents for your whole job search:<br>resume, live job openings, interviews and applications.</p>

<p align="center">
  <a href="https://karthikrshet.github.io/Career-Agents/"><strong>Have your resume marked</strong></a> ·
  <a href="./docs/CLI.md">Command line</a> ·
  <a href="./docs/MCP.md">MCP server</a> ·
  <a href="./docs/README.md">Docs</a>
</p>

<p align="center">
  <a href="https://github.com/karthikrshet/Career-Agents/actions/workflows/ci.yml"><img src="https://github.com/karthikrshet/Career-Agents/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://www.npmjs.com/package/career-agents"><img src="https://img.shields.io/npm/v/career-agents" alt="npm version"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
</p>

![A job search on the website: one opening is selected, with the skills the resume has and the one it is missing](./docs/images/jobs.png)

## What it does

- **Resume:** scores it with checks you can read in the code, shows which lines are weak and how to fix them, and exports PDF, Word, LaTeX and more.
- **Jobs:** searches Remotive, Arbeitnow, RemoteOK, Himalayas and the career pages of any company on Greenhouse, Lever, Ashby, Workable or SmartRecruiters. Each job is compared with your resume.
- **Applications:** a board for every application, with reminders to follow up, and drafts for cover letters and messages.
- **Interviews:** written and voice practice with feedback, guides for 16 companies, and 20 coding problems whose tests really run.
- **Profiles:** checks your GitHub and LinkedIn profiles.
- **Agents:** 167 prompts in 19 areas. Chat with them, or add them to Claude Code, Cursor, Codex, Copilot and others.

**It does not make things up.** Jobs come from live sources. When a fact is missing you get a `[placeholder]`, not an invented number. When the AI adds a number that was not in your resume, you get a warning.

## Start

**In your browser:** [karthikrshet.github.io/Career-Agents](https://karthikrshet.github.io/Career-Agents/) marks your resume line by line, compares it with a job posting, and lets you copy all agents. It has no server, so nothing is uploaded.

**The full website**, with live jobs, applications and interviews, runs on your own computer: `docker build -t career-agents .`, then `docker run -p 3000:3000 career-agents`, and open http://localhost:3000. No account is needed. Your data stays in your browser.

**Command line**, with Node.js 22 or newer and Git:

```bash
npx github:karthikrshet/Career-Agents resume save resume.pdf
npx github:karthikrshet/Career-Agents review resume.pdf
npx github:karthikrshet/Career-Agents pipeline search "backend engineer" --remote
```

**In Claude, Cursor, VS Code and other AI apps**, as an MCP server with 36 tools:

```bash
claude mcp add career-agents -- npx -y github:karthikrshet/Career-Agents mcp
```

The [MCP guide](./docs/MCP.md) has the setup for other apps.

**One agent in your coding assistant:**

```bash
npx github:karthikrshet/Career-Agents use rag-architect claude-code
```

**In your own code:**

```js
import { matchResumeToJob, searchJobs } from 'career-agents';
```

There is also a [browser extension](./apps/chrome-extension/README.md) that reads the job posting you are looking at, and a [VS Code extension](./vscode-extension/README.md).

AI is optional. Scores, job search, exports and coding tests work without it. For chat and rewrites, use your own key from [one of 14 providers](./docs/CONFIGURATION.md), or a model on your computer with Ollama or LM Studio.

## Agents

| Area | Agents | For example |
| --- | ---: | --- |
| Career | 33 | [ATS Resume Reviewer](./career/ats-resume-reviewer.md), [Career Accountability Coach](./career/career-accountability-coach.md), [Career Pivot to Tech Advisor](./career/career-pivot-to-tech-advisor.md) |
| Company Interviews | 16 | [Adobe Interview Coach](./company-interviews/adobe-interview-coach.md), [Amazon Interview Coach](./company-interviews/amazon-interview-coach.md), [Atlassian Interview Coach](./company-interviews/atlassian-interview-coach.md) |
| Engineering | 6 | [Backend Architect](./engineering/backend-architect.md), [Code Reviewer](./engineering/code-reviewer.md), [Database Engineer](./engineering/database-engineer.md) |
| Interview | 6 | [Behavioral Interview Specialist](./interview/behavioral-interview-specialist.md), [Group Discussion Coach](./interview/group-discussion-coach.md), [Leadership Interview Coach](./interview/leadership-interview-coach.md) |
| Networking | 5 | [Alumni Networking Advisor](./networking/alumni-networking-advisor.md), [Cold Outreach Specialist](./networking/cold-outreach-specialist.md), [LinkedIn Outreach Specialist](./networking/linkedin-outreach-specialist.md) |
| Projects | 4 | [Documentation Specialist](./projects/documentation-specialist.md), [Final Year Project Advisor](./projects/final-year-project-advisor.md), [Research Assistant](./projects/research-assistant.md) |
| Resume | 11 | [Executive Resume Advisor](./resume/executive-resume-advisor.md), [Portfolio Reviewer](./resume/portfolio-reviewer.md), [Resume Achievement Writer](./resume/resume-achievement-writer.md) |
| Startup | 4 | [Founder Advisor](./startup/founder-advisor.md), [Growth Strategist](./startup/growth-strategist.md), [Market Research Analyst](./startup/market-research-analyst.md) |
| AI Engineering | 13 | [AI Agent Architect](./ai-engineering/ai-agent-architect.md), [AI Engineer Career Coach](./ai-engineering/ai-engineer-career-coach.md), [AI Product Builder](./ai-engineering/ai-product-builder.md) |
| Cloud & Infrastructure | 10 | [AWS Cloud Architect](./cloud/aws-cloud-architect.md), [Azure Cloud Engineer](./cloud/azure-cloud-engineer.md), [Cloud Cost Optimizer](./cloud/cloud-cost-optimizer.md) |
| Cybersecurity | 10 | [Application Security Specialist](./cybersecurity/application-security-specialist.md), [Cloud Security Engineer](./cybersecurity/cloud-security-engineer.md), [Ethical Hacking Advisor](./cybersecurity/ethical-hacking-advisor.md) |
| Open Source | 10 | [Community Builder](./open-source/community-builder.md), [Developer Advocate](./open-source/developer-advocate.md), [DevRel Strategist](./open-source/devrel-strategist.md) |
| Data Engineering | 10 | [Analytics Engineer](./data-engineering/analytics-engineer.md), [Business Intelligence Specialist](./data-engineering/business-intelligence-specialist.md), [Data Architect](./data-engineering/data-architect.md) |
| Developer Relations | 10 | [API Adoption Consultant](./devrel/api-adoption-consultant.md), [Community Growth Specialist](./devrel/community-growth-specialist.md), [Conference Speaker Coach](./devrel/conference-speaker-coach.md) |
| Job Automation | 2 | [Job Hunter AI](./job-automation/job-hunter-ai.md), [Job Application Optimizer](./job-automation/job-application-optimizer.md) |
| FAANG & Top Tech | 10 | [OpenAI Career Coach](./faang/openai-career-coach.md), [Google SWE Coach](./faang/google-swe-coach.md), [Meta SWE Coach](./faang/meta-swe-coach.md) |
| AI Business | 3 | [AI Founder](./ai-business/ai-founder.md), [AI Consultant](./ai-business/ai-consultant.md), [AI Product Growth Builder](./ai-business/ai-product-growth-builder.md) |
| Modern GTM | 2 | [GTM Engineer](./gtm/gtm-engineer.md), [Clay Specialist](./gtm/clay-specialist.md) |
| Freelancing | 2 | [Freelance Founder](./freelancing/freelance-founder.md), [Upwork Specialist](./freelancing/upwork-specialist.md) |

[See all of them](./docs/AGENTS.md). There are also 10 step-by-step [workflows](./workflows) and 10 [career paths](./career-paths).

## Run your own

```bash
git clone https://github.com/karthikrshet/Career-Agents.git
cd Career-Agents/apps/web
npm install
npm run dev
```

It works without any setting. The [deployment guide](./docs/DEPLOYMENT.md) covers Vercel, Docker, accounts and shared AI.

## Contribute

Agents, fixes and bug reports are welcome. Star this repository first, then start with [Contributing](./CONTRIBUTING.md), and see how the project is built in [Architecture](./docs/ARCHITECTURE.md). Please also follow the author, [karthikrshet](https://github.com/karthikrshet), to see new projects and updates. Report security problems [privately](./SECURITY.md).

Made by [Karthik Rajesh Shet](https://karthikshet.com) and [contributors](https://github.com/karthikrshet/Career-Agents/graphs/contributors). [MIT license](./LICENSE). Version 19.1.0: [what is new](./CHANGELOG.md).

Career Agents is not connected to the companies its guides describe.
