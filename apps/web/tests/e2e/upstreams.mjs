// Loaded into the test server with NODE_OPTIONS. It answers for the job boards, GitHub and the AI provider,
// so the tests are the same every time and need no keys.
const real = globalThis.fetch;
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
const day = (back) => new Date(Date.now() - back * 86_400_000).toISOString();

const jobs = [
  { id: 1, title: "Backend Engineer", company_name: "Example Payments", candidate_required_location: "Worldwide", url: "https://remotive.com/job/1", publication_date: day(1), job_type: "full_time", salary: "", tags: ["python"], description: "<p>Requirements</p><ul><li>5+ years with Python</li><li>PostgreSQL and Docker</li><li>Kubernetes</li></ul>" },
  { id: 2, title: "Backend Developer", company_name: "Example <b>Travel</b>", candidate_required_location: "Europe", url: "javascript:alert(1)", publication_date: day(3), job_type: "contract", salary: "$90k", tags: ["java"], description: "<img src=x onerror=alert(1)><p>Java and Spring Boot are required.</p>" },
];
const repo = (name, extra = {}) => ({ name, full_name: `octo-test/${name}`, owner: { login: "octo-test" }, html_url: `https://github.com/octo-test/${name}`, description: "A small tool", fork: false, archived: false, size: 120, stargazers_count: 4, forks_count: 1, open_issues_count: 0, language: "Python", topics: ["cli"], license: { spdx_id: "MIT" }, homepage: "", has_issues: true, default_branch: "main", pushed_at: day(5), created_at: day(400), updated_at: day(5), ...extra });

function github(path) {
  if (path === "/users/octo-test") return json({ login: "octo-test", name: "Octo Test", bio: "Backend engineer", public_repos: 2, followers: 12, following: 3, created_at: day(900), html_url: "https://github.com/octo-test", avatar_url: "", blog: "", location: "Bengaluru", company: null });
  if (path === "/users/octo-test/repos") return json([repo("ledger"), repo("notes", { description: null, license: null, topics: [] })]);
  if (path.startsWith("/repos/")) return path.endsWith("/contents") || path.endsWith("/contents/") ? json([{ name: "README.md", type: "file", size: 2000 }, { name: "tests", type: "dir" }]) : json({ message: "Not Found" }, 404);
  return json({ message: "Not Found" }, 404);
}

function answer(messages) {
  const system = messages.find((item) => item.role === "system")?.content ?? "";
  const user = messages.at(-1).content;
  if (system.includes("practice interview")) return JSON.stringify({ questions: ["How would you make a payment safe to retry?", "How do you find a slow query?", "When do you add an index?", "What would you log?", "How do you roll back?"] });
  if (system.includes("experienced interviewer")) return JSON.stringify({ answers: (user.match(/^Question \d+:/gm) ?? []).map(() => ({ score: 72, feedback: "Clear, but it has no result.", better: "Add [result]." })), strengths: ["Clear structure"], improvements: ["Give a number"], summary: "A good base." });
  if (system.includes("You improve resumes")) return JSON.stringify({ resume: { header: { name: "Asha Rao" }, summary: "Backend engineer.", experience: [{ role: "Backend Engineer", company: "Example Bank", bullets: ["Rebuilt the ledger service and cut failed payments by 97%"] }], skills: ["Python"] }, changes: ["Put the result first"] });
  if (system.includes("You rewrite LinkedIn")) return JSON.stringify({ headlines: ["Backend engineer, payments", "I build ledgers", "Python and PostgreSQL"], about: "I build payment systems.", skills: ["Python"] });
  return "Start with **the ledger project**. <script>window.hacked = true</script>";
}

async function groq(path, init) {
  const key = new Headers(init.headers).get("authorization");
  if (key !== "Bearer test-key-good") return json({ error: { message: `Invalid API Key ${key}` } }, 401);
  if (path.endsWith("/models")) return json({ data: [{ id: "openai/gpt-oss-120b" }, { id: "test-model" }] });
  const body = JSON.parse(init.body);
  const text = answer(body.messages);
  if (!body.stream) return json({ model: body.model, choices: [{ message: { content: text }, finish_reason: "stop" }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
  const pieces = text.match(/.{1,9}/gs) ?? [];
  return new Response(new ReadableStream({
    async start(controller) {
      for (const piece of pieces) {
        controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ model: body.model, choices: [{ delta: { content: piece } }] })}\n\n`));
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
      controller.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
      controller.close();
    },
  }), { headers: { "content-type": "text/event-stream" } });
}

globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === "object" && "url" in input ? input.url : input);
  if (["localhost", "127.0.0.1"].includes(url.hostname)) return real(input, init);
  if (url.hostname === "remotive.com") return json({ jobs });
  if (url.hostname === "api.github.com") return github(url.pathname);
  if (url.hostname === "api.groq.com") return groq(url.pathname, init);
  if (url.hostname === "boards-api.greenhouse.io" && url.pathname.includes("/exampleco/")) return json({ jobs: [{ id: 9, title: "Platform Engineer", location: { name: "Pune" }, absolute_url: "https://boards.greenhouse.io/exampleco/jobs/9", updated_at: day(2), content: "&lt;p&gt;Go and Kubernetes&lt;/p&gt;" }], meta: {} });
  if (/arbeitnow|remoteok|himalayas/.test(url.hostname)) return new Response("busy", { status: 503 });
  return json({ message: "Not in this test" }, 404);
};
