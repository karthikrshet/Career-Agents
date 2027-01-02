<!-- Written by scripts/generate-docs.js. Change that file, then run: npm run generate -->

# MCP server

The server runs on your computer and gives your AI app 36 career tools and every agent as a prompt. It needs Node.js 22 or newer.

npm may still give you version 18, which does not have everything that is described here. If `npx career-agents --version` starts with 18, write `github:karthikrshet/Career-Agents` in place of the package name `career-agents`.

## Connect your app

### Claude Code

Run this in a terminal.

```bash
claude mcp add career-agents -- npx -y career-agents mcp
```

### Claude Desktop

Add this in Settings, Developer, Edit Config. Then restart Claude.

```json
{
  "mcpServers": {
    "career-agents": {
      "command": "npx",
      "args": [
        "-y",
        "career-agents",
        "mcp"
      ]
    }
  }
}
```

### Cursor

Save this as .cursor/mcp.json in your project.

```json
{
  "mcpServers": {
    "career-agents": {
      "command": "npx",
      "args": [
        "-y",
        "career-agents",
        "mcp"
      ]
    }
  }
}
```

### VS Code

Save this as .vscode/mcp.json in your project.

```json
{
  "servers": {
    "career-agents": {
      "command": "npx",
      "args": [
        "-y",
        "career-agents",
        "mcp"
      ]
    }
  }
}
```

### Codex

Run this in a terminal.

```bash
codex mcp add career-agents -- npx -y career-agents mcp
```

### Gemini CLI

Run this in a terminal.

```bash
gemini mcp add career-agents npx -y career-agents mcp
```

### Windsurf

Add this to ~/.codeium/windsurf/mcp_config.json.

```json
{
  "mcpServers": {
    "career-agents": {
      "command": "npx",
      "args": [
        "-y",
        "career-agents",
        "mcp"
      ]
    }
  }
}
```

On Windows, some apps need `cmd` as the command and `["/c", "npx", "-y", "career-agents", "mcp"]` as its arguments.

## Things to ask

- Save my resume from resume.pdf, then find remote Go jobs that fit it.
- Is this posting still open? (with a Greenhouse, Lever, Ashby, Workable or SmartRecruiters link)
- What does my resume miss for this job?
- Act as the system design coach and interview me.

## Tools

| Tool | What it does | Changes something |
| --- | --- | --- |
| `search_agents` | Find specialist agents by keyword, skill, company or role. Returns ids to use with agent_details. | No |
| `agent_details` | The full system prompt and metadata of one agent. Follow the prompt to act as that agent. | No |
| `recommend_agents` | Suggest agents, workflows and bundles for a set of skills, a role and a target company. Each one says why it was picked. | No |
| `company_track` | Interview stages, skills, agents and resources for a company with a profile. | No |
| `career_path` | Skills, agents and workflows for a role such as ai-engineer or product-manager. | No |
| `workflow_lookup` | The steps, prerequisites and agents of a workflow such as ats-optimization or salary-negotiation. | No |
| `knowledge_graph` | How agents, skills, companies, career paths and workflows connect. Give one entity, or two as "path from X to Y". | No |
| `save_resume` | Store a resume on this computer so the other tools can use it without being given it again. | Yes |
| `analyze_resume` | Score a resume out of 100 and list what to change: contact details, structure, skills, action verbs, results and length. Optionally against a job description, role or company. | No |
| `job_match` | Compare a resume with a job description: skills shown, implied and missing, with required skills counted double. | No |
| `resume_keyword_heatmap` | How often each skill of a job description appears in a resume. | No |
| `career_gap_analysis` | Compare a resume with the usual requirements of a company, a role or both. | No |
| `career_action_plan` | A 90-day plan built from the company profile and, with a job description, the gaps in the resume. | No |
| `linkedin_review` | Check pasted LinkedIn profile text: headline, About, Experience and skills for a role. | No |
| `generate_cover_letter` | A cover letter that uses only facts from the resume. Missing facts are left as [placeholders]. | No |
| `search_jobs` | Search live job boards (Remotive, Arbeitnow, RemoteOK, Himalayas) and, if named, company career pages. Ranks by the saved resume when there is one. | No |
| `career_pipeline_scan` | Every open role on a company career page hosted by Greenhouse, Lever, Ashby, Workable or SmartRecruiters. | No |
| `analyze_job_posting` | Check whether a Greenhouse, Lever, Ashby, Workable or SmartRecruiters posting is still open, read its requirements, and compare it with the saved resume. | No |
| `career_pipeline_track` | List applications, add one, or change its status. Stored in a Markdown file on this computer. | Yes |
| `career_pipeline_stats` | Counts per stage, interview rate, and applications that have waited a week or more for an answer. | No |
| `generate_followup` | A short follow-up for an application. Uses the tracker and the saved resume when they have the facts. | No |
| `interview_plan` | Interview stages of a company and questions to practise, including one for each skill the job asks for. | No |
| `mock_interview` | Without qaPairs: questions for a company. With qaPairs: checks each answer for length, own actions, a result and a number. It does not judge technical correctness, so assess that yourself. | No |
| `generate_star_bank` | One worksheet per company principle, starting from matching bullets of the saved resume. The candidate fills in the story. | No |
| `get_memory` | The resume and applications stored on this computer. | No |
| `search_memory` | Search the saved resume, tracked applications and the agent catalog. | No |
| `generate_resume_docx` | Write a resume as a single-column .docx with real headings. | Yes |
| `generate_resume_pdf` | Write a resume as a single-column PDF with selectable text. | Yes |
| `generate_interview_prep_pdf` | Write interview questions and answers as a PDF. | Yes |
| `generate_career_roadmap_xlsx` | Write phases with durations, tasks and status as an .xlsx file. | Yes |
| `github_review` | Read a public GitHub profile: languages, stars, activity, and whether the top repositories have a README, tests in CI and a license. | No |
| `github_push_file` | Create or replace one file in a repository. Show the user the content and the repository first. | Yes |
| `github_create_repo` | Create a repository. Private unless isPrivate is false. | Yes |
| `github_sync_portfolio` | Write RESUME.md, and optionally a cover letter and projects, to a repository. A new repository is private unless isPrivate is false. | Yes |
| `github_create_issue` | Open an issue in a repository. | Yes |
| `github_create_pr` | Open a pull request between two branches. | Yes |

## Settings

The server reads these from its environment. All are optional.

- `GITHUB_TOKEN`: needed by the tools that write to GitHub, and raises GitHub's limit for profile checks.
- `CAREER_AGENTS_OUTPUT_DIR`: the only folder where files are written. The default is `exports` in the data folder.
- `CAREER_AGENTS_HOME`: where your resume and applications are kept.

Nothing is sent to us. Job searches go to the job boards, and GitHub checks go to GitHub.
