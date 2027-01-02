# Command line

Needs Node.js 22 or newer. Run it without installing, or install it once:

```bash
npx career-agents help
npm install -g career-agents
```

npm may still give you version 18, which does not have everything that is described here. If `npx career-agents --version` starts with 18, write `github:karthikrshet/Career-Agents` in place of `career-agents`.

## Start with your resume

Save it once, and the other commands use it. PDF, DOCX, TXT, Markdown, JSON and public https links work.

```bash
career-agents resume save resume.pdf
career-agents review resume.pdf              # what to change
career-agents ats resume.pdf                 # every check with its score
career-agents improve resume.pdf             # weak bullets with better wording
career-agents resume match resume.pdf job.txt
career-agents resume build                   # answer questions, get a clean resume
```

## Find jobs

```bash
career-agents pipeline search "backend engineer" --remote
career-agents pipeline scan stripe           # one company's open roles
career-agents pipeline check <link>          # is this posting still open?
career-agents pipeline match job.txt         # compare it with your resume
```

Searches read Remotive, Arbeitnow, RemoteOK and Himalayas. Company pages can be on Greenhouse, Lever, Ashby, Workable or SmartRecruiters.

For US postings, run `career-agents pipeline scan thejobsapi --query "engineer"`. This reads up to 100 matches from the free daily feed of 500 US jobs from The [Jobs API](https://thejobsapi.com/docs). The title is optional. The command needs no key and sends no resume. Regular searches do not call this feed.

## Keep track

```bash
career-agents pipeline add "Example Co" "Backend Engineer"
career-agents pipeline status "Example Co" interviewing
career-agents pipeline due                   # who to follow up with
career-agents pipeline cover "Example Co" "Backend Engineer" --jd job.txt
career-agents pipeline digest
```

## Prepare

```bash
career-agents mock google behavioral
career-agents roadmap google
career-agents github <username>
career-agents linkedin profile.txt
career-agents project backend my-api         # a starter project with passing tests
```

## Use the agents

```bash
career-agents search "system design"
career-agents show rag-architect             # print the prompt
career-agents run rag-architect              # chat, with an AI key or Ollama
career-agents use rag-architect claude-code  # add it to your project
```

`career-agents help` and `career-agents pipeline help` list everything. `career-agents doctor` checks the installation.
