import Link from "next/link";
import { ArrowRight, Terminal } from "lucide-react";
import { BulletDemo } from "@/components/app/bullet-demo";
import { CopyButton } from "@/components/app/copy-button";
import { Button } from "@/components/ui/button";
import { PROBLEMS } from "@/data/problems";
import { NAV, REPO, EXTERNAL } from "@/lib/nav";
import { agents, divisions } from "@/server/catalog";
import { companyGuides } from "@/server/companies";

export const dynamic = "force-static";

const FACTS = ["Your resume and scores stay in your browser", "No account needed", "MIT license"];

export default async function HomePage() {
  const companies = await companyGuides();
  const tools = NAV.filter((group) => group.title === "Apply" || group.title === "Prepare").flatMap((group) => group.items);
  const structuredData = { "@context": "https://schema.org", "@type": "SoftwareApplication", name: "Career Agents", applicationCategory: "BusinessApplication", operatingSystem: "Web, Node.js", offers: { "@type": "Offer", price: 0, priceCurrency: "USD" }, license: "https://opensource.org/licenses/MIT", codeRepository: REPO };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:py-24">
        <div>
          <h1 className="text-4xl font-bold leading-[1.1] sm:text-5xl">Your job search, with an expert for every step</h1>
          <p className="mt-5 text-lg text-muted-foreground">Fix your resume, find live openings that fit it, practise interviews and keep track of every application. {agents.length} specialist agents help you, and all of it is open source.</p>
          <div className="mt-8 flex flex-wrap gap-3"><Button asChild size="lg"><Link href="/resume">Check my resume <ArrowRight aria-hidden /></Link></Button><Button asChild size="lg" variant="outline"><Link href="/jobs">Find jobs</Link></Button></div>
          <ul className="mt-8 space-y-1 text-sm text-muted-foreground">{FACTS.map((fact) => <li key={fact}>{fact}</li>)}</ul>
        </div>
        <BulletDemo />
      </section>

      <section className="border-y bg-card/50">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-bold sm:text-3xl">From first draft to offer</h2>
          <ul className="mt-8 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">{tools.map(({ href, name, description, icon: Icon }) => <li key={href}><Link href={href} className="group flex gap-4"><Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden /><span><span className="block font-semibold group-hover:underline">{name}</span><span className="text-sm text-muted-foreground">{description}</span></span></Link></li>)}</ul>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2">
        <div>
          <h2 className="text-2xl font-bold sm:text-3xl">It does not make things up</h2>
          <p className="mt-4 text-muted-foreground">Scores come from checks you can read in the code. Jobs come straight from job boards and company career pages. When a fact is missing, you get a [placeholder] to fill in, not an invented number.</p>
          <p className="mt-4 text-muted-foreground">AI is optional. Bring your own key from Groq, Gemini, OpenAI, Anthropic and others, or run a model on your own computer with Ollama.</p>
        </div>
        <dl className="grid grid-cols-2 gap-6 self-center">{([[agents.length, "specialist agents"], [divisions.length, "career areas"], [companies.length, "company guides"], [PROBLEMS.length, "coding problems with tests"]] as const).map(([value, label]) => <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="text-4xl font-bold tabular-nums">{value}</dd></div>)}</dl>
      </section>

      <section className="border-t bg-card/50">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-bold sm:text-3xl">Also in your terminal and your AI app</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">The same tools run as a command line program and as an MCP server for Claude, Cursor, VS Code and Codex.</p>
          <div className="mt-6 grid gap-4 lg:grid-cols-2">{[["Try the command line", "npx career-agents help"], ["Add it to Claude Code", "claude mcp add career-agents -- npx -y career-agents mcp"]].map(([title, command]) => <div key={command} className="rounded-xl border bg-background p-4"><p className="mb-3 flex items-center gap-2 text-sm font-medium"><Terminal className="size-4 text-primary" aria-hidden /> {title}</p><div className="flex items-center gap-3"><code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-sm">{command}</code><CopyButton text={command} /></div></div>)}</div>
          <div className="mt-8 flex flex-wrap gap-3"><Button asChild variant="outline"><Link href="/mcp">Set up another app</Link></Button><Button asChild variant="outline"><a href={REPO} {...EXTERNAL}>See the code on GitHub</a></Button></div>
        </div>
      </section>
    </>
  );
}
