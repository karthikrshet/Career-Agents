"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { Bot, Check, Lightbulb, Play, RotateCcw, Square } from "lucide-react";
import { Markdown } from "@/components/app/markdown";
import { Busy, ErrorNote, Field, Panel, Tag, inputClass, textareaClass } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { isCorrect, PROBLEMS, starterCode, type Json, type Problem } from "@/data/problems";
import { useRequest } from "@/hooks/use-request";
import { aiSettings, api, streamAnswer, track } from "@/lib/api";
import { runCode, type Language, type RunResult } from "@/lib/run-code";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const Editor = dynamic(() => import("@/components/app/code-editor"), { ssr: false, loading: () => <div className="h-96 animate-pulse rounded-lg border bg-muted" /> });

const FREE = "free";
const LOCAL: { id: Language; name: string }[] = [{ id: "javascript", name: "JavaScript" }, { id: "typescript", name: "TypeScript" }, { id: "python", name: "Python" }];
const SCRATCH: Record<string, string> = { javascript: 'console.log("Hello");\n', typescript: 'const name: string = "Hello";\nconsole.log(name);\n', python: 'print("Hello")\n', java: 'public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello");\n  }\n}\n', cpp: '#include <iostream>\n\nint main() {\n  std::cout << "Hello\\n";\n}\n', go: 'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("Hello")\n}\n' };
const show = (value: Json | undefined) => (value === undefined ? "nothing" : JSON.stringify(value));
const levels = { Easy: "good", Medium: "warn", Hard: "bad" } as const;

export function Playground() {
  const router = useRouter();
  const slug = useSearchParams().get("problem") ?? PROBLEMS[0].slug;
  const problem = PROBLEMS.find((item) => item.slug === slug);
  const { code: saved, saveCode, solved, markSolved } = useStore();
  const [language, setLanguage] = useState<string>("javascript");
  const [remote, setRemote] = useState<{ id: string; name: string }[]>([]);
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const [stdin, setStdin] = useState("");
  const [result, setResult] = useState<(RunResult & { key: string }) | null>(null);
  const [status, setStatus] = useState("");
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    api<{ languages: { id: string; name: string }[] }>("/api/coding/run").then((data) => setRemote(data.languages)).catch(() => {});
    return () => controller.current?.abort();
  }, []);

  const local = LOCAL.some((item) => item.id === language);
  const active = problem && !local ? "javascript" : language;
  const key = `${problem?.slug ?? FREE}:${active}`;
  const starter = problem ? starterCode(problem, active as Language) : SCRATCH[active] ?? "";
  const code = saved[key] ?? starter;
  const shownResult = result?.key === key ? result : null;
  const passed = problem && shownResult ? shownResult.tests.filter((test) => !test.error && isCorrect(problem, test.actual, problem.tests[test.index].expected)).length : 0;
  const list = useMemo(() => PROBLEMS.filter((item) => (!level || item.level === level) && `${item.title} ${item.topics.join(" ")}`.toLowerCase().includes(query.trim().toLowerCase())), [level, query]);

  const open = (next: string) => {
    controller.current?.abort();
    router.replace(`/playground?problem=${next}`, { scroll: false });
  };
  const run = async () => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setResult(null);
    setStatus("Running");
    let next: RunResult;
    if (LOCAL.some((item) => item.id === active)) next = await runCode(active as Language, code, problem, setStatus, current.signal);
    else {
      try {
        const data = await api<{ stdout: string; stderr: string; status: string }>("/api/coding/run", { body: { language: active, source: code, stdin }, signal: current.signal });
        next = { output: data.stdout, error: data.stderr || undefined, tests: [] };
      } catch (err) {
        next = { output: "", error: (err as Error).message, tests: [] };
      }
    }
    if (controller.current !== current) return;
    setStatus("");
    setResult({ ...next, key });
    if (problem && !next.error && next.tests.length === problem.tests.length && next.tests.every((test) => !test.error && isCorrect(problem, test.actual, problem.tests[test.index].expected))) {
      markSolved(problem.slug, active);
      track("problem_solved");
    }
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[16rem_minmax(0,1fr)] 2xl:grid-cols-[16rem_minmax(0,2fr)_minmax(0,3fr)]">
      <Panel className="p-3 sm:p-3">
        <div className="mb-3 flex gap-2 lg:block lg:space-y-2">
          <input type="search" aria-label="Search problems" placeholder="Search" className={inputClass} value={query} onChange={(event) => setQuery(event.target.value)} />
          <select aria-label="Level" className={inputClass} value={level} onChange={(event) => setLevel(event.target.value)}><option value="">All levels</option><option>Easy</option><option>Medium</option><option>Hard</option></select>
        </div>
        <p className="mb-2 px-2 text-sm text-muted-foreground">{Object.keys(solved).filter((name) => PROBLEMS.some((item) => item.slug === name)).length} of {PROBLEMS.length} solved</p>
        <ul className="max-h-56 overflow-y-auto lg:max-h-[60dvh]">
          {list.map((item) => <li key={item.slug}><button type="button" aria-current={item.slug === slug} onClick={() => open(item.slug)} className={cn("flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-sm", item.slug === slug ? "bg-primary/15 text-primary" : "hover:bg-secondary")}><span className="flex items-center gap-2">{solved[item.slug] ? <Check className="size-4 shrink-0 text-success" aria-label="Solved" /> : <span className="size-4 shrink-0" />}{item.title}</span><span className="text-xs text-muted-foreground">{item.level}</span></button></li>)}
          <li><button type="button" aria-current={!problem} onClick={() => open(FREE)} className={cn("mt-1 min-h-10 w-full rounded-lg px-2 py-2 pl-8 text-left text-sm", !problem ? "bg-primary/15 text-primary" : "hover:bg-secondary")}>Empty editor</button></li>
        </ul>
      </Panel>

      {problem && <Description key={problem.slug} problem={problem} />}

      <div className={cn("min-w-0 space-y-4 lg:col-start-2", problem ? "2xl:col-start-3" : "2xl:col-span-2")}>
        <Panel className="p-3 sm:p-3">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <select aria-label="Language" className={cn(inputClass, "w-auto")} value={active} onChange={(event) => setLanguage(event.target.value)}>{[...LOCAL, ...(problem ? [] : remote)].map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
            <Button variant="ghost" size="sm" disabled={code === starter} onClick={() => { if (window.confirm("Replace your code with the start code?")) saveCode(key, starter); }}><RotateCcw aria-hidden /> Start over</Button>
            <div className="ml-auto">{status ? <Button size="sm" variant="outline" onClick={() => controller.current?.abort()}><Square aria-hidden /> Stop</Button> : <Button size="sm" onClick={() => void run()}><Play aria-hidden /> {problem ? "Run tests" : "Run"}</Button>}</div>
          </div>
          <Editor value={code} language={active} onChange={(value) => saveCode(key, value)} onRun={() => void run()} />
          {!problem && !local && <Field label="Input" className="mt-3"><textarea className={textareaClass} rows={2} value={stdin} onChange={(event) => setStdin(event.target.value)} /></Field>}
          <p className="mt-2 text-xs text-muted-foreground">Ctrl Enter runs your code. It is saved in this browser.</p>
        </Panel>
        {status && <Busy>{status}…</Busy>}
        {shownResult && (
          <Panel title={problem && shownResult.tests.length ? `${passed} of ${problem.tests.length} tests pass` : "Output"}>
            {shownResult.error && <pre role="alert" className="mb-3 overflow-x-auto whitespace-pre-wrap rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">{shownResult.error}</pre>}
            {shownResult.output && <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{shownResult.output}</pre>}
            {!shownResult.error && !shownResult.output && shownResult.tests.length === 0 && <p className="text-sm text-muted-foreground">The code ran and printed nothing.</p>}
            {problem && <ul className="space-y-2">{shownResult.tests.map((test) => {
              const expected = problem.tests[test.index];
              const good = !test.error && isCorrect(problem, test.actual, expected.expected);
              return (
                <li key={test.index}><details open={!good} className="rounded-lg border p-3 text-sm"><summary className="flex cursor-pointer items-center gap-2"><Tag tone={good ? "good" : "bad"}>{good ? "Pass" : "Fail"}</Tag> Test {test.index + 1} <span className="ml-auto tabular-nums text-muted-foreground">{test.time.toFixed(1)} ms</span></summary>
                  <dl className="mt-3 grid gap-x-4 gap-y-1 font-mono text-xs [overflow-wrap:anywhere] sm:grid-cols-[6rem_1fr]"><dt className="text-muted-foreground">Input</dt><dd>{expected.args.map(show).join(", ")}</dd><dt className="text-muted-foreground">Expected</dt><dd>{show(expected.expected)}</dd><dt className="text-muted-foreground">{test.error ? "Error" : "Your answer"}</dt><dd className="whitespace-pre-wrap">{test.error ?? show(test.actual)}</dd>{test.output && <><dt className="text-muted-foreground">Printed</dt><dd className="whitespace-pre-wrap">{test.output}</dd></>}</dl></details></li>
              );
            })}</ul>}
          </Panel>
        )}
        {problem && <Coach key={problem.slug} problem={problem} code={code} language={active} result={shownResult} />}
      </div>
    </div>
  );
}

function Description({ problem }: { problem: Problem }) {
  const [hints, setHints] = useState(0);
  return (
    <Panel className="lg:col-start-2" title={problem.title} actions={<Tag tone={levels[problem.level]}>{problem.level}</Tag>}>
      <div className="space-y-4">
        <p className="leading-relaxed">{problem.statement}</p>
        <div className="space-y-2">{problem.tests.slice(0, 2).map((test, index) => <pre key={index} className="overflow-x-auto rounded-lg bg-muted p-3 text-sm">{problem.signature.name}({test.args.map(show).join(", ")}) → {show(test.expected)}</pre>)}</div>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{problem.limits.map((limit) => <li key={limit}>{limit}</li>)}</ul>
        <div className="flex flex-wrap gap-2">{problem.topics.map((topic) => <Tag key={topic}>{topic}</Tag>)}</div>
        {hints > 0 && <ol className="list-decimal space-y-1 pl-5 text-sm">{problem.hints.slice(0, hints).map((hint) => <li key={hint}>{hint}</li>)}</ol>}
        {hints < problem.hints.length && <Button size="sm" variant="outline" onClick={() => setHints(hints + 1)}><Lightbulb aria-hidden /> {hints ? "Next hint" : "Give me a hint"}</Button>}
      </div>
    </Panel>
  );
}

function Coach({ problem, code, language, result }: { problem: Problem; code: string; language: string; result: RunResult | null }) {
  const [text, setText] = useState("");
  const { busy, error, run } = useRequest();
  const ask = (question: string) =>
    run("Reading your code", async (signal) => {
      setText("");
      const failed = result?.tests.filter((test) => test.error || !isCorrect(problem, test.actual, problem.tests[test.index].expected)).map((test) => `Input ${show(problem.tests[test.index].args)}, expected ${show(problem.tests[test.index].expected)}, got ${test.error ?? show(test.actual)}`);
      const content = `${question}\n\nProblem: ${problem.statement}\n\nMy ${language} code:\n\`\`\`${language}\n${code}\n\`\`\`${result?.error ? `\n\nError: ${result.error}` : failed?.length ? `\n\nFailing tests:\n${failed.slice(0, 3).join("\n")}` : ""}`;
      await streamAnswer("/api/copilot", { agentId: "technical-interview-coach", settings: aiSettings(), messages: [{ role: "user", content }] }, (piece) => setText((current) => current + piece), signal);
    });
  return (
    <Panel title="Coach" description="Uses your AI provider.">
      <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => void ask("Give me one hint for the next step. Do not write the solution.")}><Bot aria-hidden /> What next?</Button><Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => void ask("Review my code as an interviewer: is it correct, what are its time and memory costs, and what would you ask me about it? Do not rewrite it.")}>Review my code</Button></div>
      {busy && !text && <div className="mt-3"><Busy>{busy}…</Busy></div>}
      <ErrorNote className="mt-3">{error}</ErrorNote>
      {text && <div className="mt-4"><Markdown>{text}</Markdown></div>}
    </Panel>
  );
}
