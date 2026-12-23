import { z } from "zod";
import { secureFetch } from "../../../../../../../packages/security";
import { remoteRunner } from "@/server/config";
import { cached } from "@/server/jobs";
import { ApiError, route } from "@/server/route";

export const maxDuration = 60;

// How each language is called by Judge0 (a pattern, because its ids change between versions) and Piston.
const LANGUAGES = {
  java: { name: "Java", judge0: /^Java \(/, piston: "java", file: "Main.java" },
  cpp: { name: "C++", judge0: /^C\+\+ \(GCC/, piston: "c++", file: "main.cpp" },
  c: { name: "C", judge0: /^C \(GCC/, piston: "c", file: "main.c" },
  go: { name: "Go", judge0: /^Go \(/, piston: "go", file: "main.go" },
  rust: { name: "Rust", judge0: /^Rust \(/, piston: "rust", file: "main.rs" },
  csharp: { name: "C#", judge0: /^C# \(/, piston: "csharp", file: "main.cs" },
  kotlin: { name: "Kotlin", judge0: /^Kotlin \(/, piston: "kotlin", file: "main.kt" },
} as const;
type Language = keyof typeof LANGUAGES;

const output = (stdout: unknown, stderr: unknown, status: string) => ({ stdout: String(stdout ?? "").slice(0, 100_000), stderr: String(stderr ?? "").slice(0, 100_000), status });

async function judge0(base: string, language: Language, source: string, stdin: string) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (process.env.JUDGE0_API_KEY) headers[process.env.JUDGE0_API_HOST ? "X-RapidAPI-Key" : "X-Auth-Token"] = process.env.JUDGE0_API_KEY;
  if (process.env.JUDGE0_API_HOST) headers["X-RapidAPI-Host"] = process.env.JUDGE0_API_HOST;
  const versions = await cached(`judge0:${base}`, async () => {
    const list = await secureFetch(`${base}/languages`, { headers, allowedProvider: "judge0", timeout: 15_000 });
    if (!list.ok) throw new ApiError(502, "The code runner did not answer. Try again.", "RUNNER_FAILED");
    return (await list.json()) as { id: number; name: string }[];
  }, 60 * 60_000);
  const id = versions.filter((item) => LANGUAGES[language].judge0.test(item.name)).sort((a, b) => b.id - a.id)[0]?.id;
  if (!id) throw new ApiError(503, `The code runner does not support ${LANGUAGES[language].name}.`, "NO_RUNNER");
  const encode = (text: string) => Buffer.from(text).toString("base64");
  const decode = (text: string | null) => (text ? Buffer.from(text, "base64").toString("utf8") : "");
  const response = await secureFetch(`${base}/submissions?base64_encoded=true&wait=true`, { method: "POST", headers, allowedProvider: "judge0", timeout: 40_000, body: JSON.stringify({ language_id: id, source_code: encode(source), stdin: encode(stdin), cpu_time_limit: 5, memory_limit: 256_000 }) });
  if (!response.ok) throw new ApiError(502, "The code runner did not answer. Try again.", "RUNNER_FAILED");
  const data = await response.json();
  return output(decode(data.stdout), decode(data.compile_output) || decode(data.stderr) || decode(data.message), data.status?.description ?? "");
}

async function piston(base: string, language: Language, source: string, stdin: string) {
  const spec = LANGUAGES[language];
  const response = await secureFetch(`${base}/execute`, { method: "POST", headers: { "Content-Type": "application/json", ...(process.env.PISTON_API_KEY ? { Authorization: process.env.PISTON_API_KEY } : {}) }, allowedProvider: "piston", timeout: 40_000, body: JSON.stringify({ language: spec.piston, version: "*", files: [{ name: spec.file, content: source }], stdin }) });
  if (!response.ok) throw new ApiError(502, "The code runner did not answer. Try again.", "RUNNER_FAILED");
  const { run, compile } = await response.json();
  return compile?.code ? output("", compile.stderr || compile.output, "Compilation Error") : output(run?.stdout, run?.stderr, run?.code === 0 ? "Accepted" : `Exited with code ${run?.code ?? "?"}`);
}

/** Languages this server can run. JavaScript, TypeScript and Python run in the browser instead. */
export const GET = route({}, () => ({ languages: remoteRunner() ? Object.entries(LANGUAGES).map(([id, { name }]) => ({ id, name })) : [] }));

export const POST = route({ limit: ["run", 15], maxBytes: 200_000, body: z.object({ language: z.enum(Object.keys(LANGUAGES) as [Language, ...Language[]]), source: z.string().min(1).max(100_000), stdin: z.string().max(50_000).default("") }) }, ({ body: { language, source, stdin } }) => {
  const base = remoteRunner().replace(/\/$/, "");
  if (!base) throw new ApiError(503, "This language needs a code runner, and none is set up on this site.", "NO_RUNNER");
  return process.env.JUDGE0_API_URL?.trim() ? judge0(base, language, source, stdin) : piston(base, language, source, stdin);
});
