import type { Metadata } from "next";
import Link from "next/link";
import { Article } from "@/components/layout/site";
import { EXTERNAL, REPO } from "@/lib/nav";

export const metadata: Metadata = { title: "Docs", description: "How to use Career Agents on the web, in the terminal, over MCP and through its API." };

const Code = ({ children }: { children: string }) => <pre><code>{children}</code></pre>;

export default function DocsPage() {
  return (
    <Article title="Docs" intro="Four ways to use Career Agents. They share the same code, so they give the same results.">
      <h2>On the web</h2>
      <ol>
        <li><Link href="/resume">Check your resume.</Link> Upload it, pick a role, and work through the list.</li>
        <li><Link href="/jobs">Search for jobs.</Link> Each one shows which of its skills your resume has.</li>
        <li>Save the ones you like, and draft a letter from the job or from <Link href="/tracker">Applications</Link>.</li>
        <li><Link href="/interview">Practise</Link> before each interview.</li>
      </ol>
      <h2>AI provider</h2>
      <p>Scores, job search, exports and coding tests work without AI. Chat, rewrites and interview feedback need a key. Add one in <Link href="/settings">Settings</Link>. Groq and Google Gemini have free plans.</p>
      <h2>In the terminal</h2>
      <p>Needs Node.js 22 or newer.</p>
      <Code>{`npx career-agents resume save resume.pdf
npx career-agents review resume.pdf
npx career-agents pipeline search "backend engineer" --remote
npx career-agents pipeline match job.txt
npx career-agents use rag-architect claude-code
npx career-agents help`}</Code>
      <h2>In Claude, Cursor and other AI apps</h2>
      <p>The <Link href="/mcp">MCP page</Link> has the setup for each app and the list of tools.</p>
      <h2>Browser extension</h2>
      <p>It reads the job posting you are looking at, compares it with your resume, and saves it to your applications. It is not in the Chrome Web Store yet. <a href={`${REPO}/tree/main/apps/chrome-extension`} {...EXTERNAL}>Build it from the source</a>, and connect it with a token from <Link href="/settings#account">Settings</Link>.</p>
      <h2>API</h2>
      <p>The agent catalog is public and read-only. No key is needed.</p>
      <Code>{`GET /api/v1/agents?q=system+design&limit=10
GET /api/v1/agents?division=interview
GET /api/v1/agents/rag-architect`}</Code>
      <p>With a token from Settings, you can read and change your applications:</p>
      <Code>{`GET    /api/jobs/applications
POST   /api/jobs/applications      {"company": "Acme", "role": "Engineer"}
PATCH  /api/jobs/applications/:id  {"status": "Onsite"}
DELETE /api/jobs/applications/:id

Authorization: Bearer ca_...`}</Code>
      <p>Errors come back as <code>{`{"error": "What went wrong", "code": "RATE_LIMITED"}`}</code> with a matching status code. After a 429, wait for the seconds in <code>Retry-After</code>.</p>
      <h2>Run your own copy</h2>
      <Code>{`git clone ${REPO}.git
cd Career-Agents/apps/web
npm install
npm run dev`}</Code>
      <p>It works without any setting. For accounts, a shared AI key or more languages in coding practice, see <a href={`${REPO}/blob/main/docs/DEPLOYMENT.md`} {...EXTERNAL}>the deployment guide</a>.</p>
      <h2>Something does not work?</h2>
      <p><a href={`${REPO}/issues`} {...EXTERNAL}>Open an issue</a> with what you did and what you saw. Report security problems <a href={`${REPO}/security/policy`} {...EXTERNAL}>privately</a>.</p>
    </Article>
  );
}
