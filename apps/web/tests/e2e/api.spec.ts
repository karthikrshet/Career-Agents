import { expect, test, type APIRequestContext, type PlaywrightWorkerArgs } from "@playwright/test";

const origin = "http://localhost:3100";
const password = "a long test password";
const resumeText = "Asha Rao\nasha@example.com\n\nExperience\nBackend Engineer, Example Bank, 2021 - 2024\n- Built a ledger service in Python and PostgreSQL that handles 4,000 payments a day\n\nSkills\nPython, PostgreSQL, Docker\n\nEducation\nBSc Computer Science, Example University";
const good = { keys: { groq: ["test-key-good"] } };
let count = 0;

/** A caller with its own address and cookies. */
const client = (playwright: PlaywrightWorkerArgs["playwright"], headers: Record<string, string> = {}) => playwright.request.newContext({ baseURL: origin, extraHTTPHeaders: { origin, "x-real-ip": `198.51.100.${(count = (count + 1) % 250)}`, ...headers } });
const unique = () => `person-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

async function signUp(api: APIRequestContext, email = unique()) {
  expect((await api.post("/api/auth/register", { data: { name: "Test Person", email, password } })).status()).toBe(200);
  await signIn(api, email);
  return email;
}
async function signIn(api: APIRequestContext, email: string, secret = password) {
  const { csrfToken } = await (await api.get("/api/auth/csrf")).json();
  return api.post("/api/auth/callback/credentials", { form: { csrfToken, email, password: secret, json: "true" } });
}

test("answers with security headers and no secrets", async ({ playwright }) => {
  const api = await client(playwright);
  const page = await api.get("/");
  expect(page.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(page.headers()["x-powered-by"]).toBeUndefined();
  const health = await (await api.get("/api/system/health")).text();
  expect(health).not.toMatch(/postgres|secret|key/i);
});

test("refuses requests from other sites", async ({ playwright }) => {
  const api = await client(playwright, { origin: "https://evil.example" });
  expect((await api.post("/api/jobs/applications", { data: { company: "A", role: "B" } })).status()).toBe(403);
  expect((await api.delete("/api/account", { data: { email: "a@example.com" } })).status()).toBe(403);
});

test("limits each caller on its own", async ({ playwright }) => {
  const [busy, calm] = [await client(playwright), await client(playwright)];
  const statuses: number[] = [];
  for (let i = 0; i < 12; i++) statuses.push((await busy.post("/api/github/analyze", { data: { username: "octo-test" } })).status());
  expect(statuses.filter((status) => status === 200)).toHaveLength(10);
  const blocked = await busy.post("/api/github/analyze", { data: { username: "octo-test" } });
  expect(blocked.status()).toBe(429);
  expect(Number(blocked.headers()["retry-after"])).toBeGreaterThan(0);
  expect((await calm.post("/api/github/analyze", { data: { username: "octo-test" } })).status()).toBe(200);
});

test("scores a resume and names real gaps", async ({ playwright }) => {
  const api = await client(playwright);
  const weak = await (await api.post("/api/resume/evaluate", { data: { text: "I am a hard worker and team player who wants a job in software." } })).json();
  const strong = await (await api.post("/api/resume/evaluate", { data: { text: resumeText, jobDescription: "Requirements: Python, Kubernetes" } })).json();
  expect(strong.analysis?.overallScore ?? strong.overallScore).toBeGreaterThan(weak.analysis?.overallScore ?? weak.overallScore);
  expect(JSON.stringify(strong)).toContain("Kubernetes");
  expect((await api.post("/api/resume/evaluate", { data: { text: 5 } })).status()).toBe(400);
});

test("shows live jobs, ranked, with unsafe links removed", async ({ playwright }) => {
  const api = await client(playwright);
  const result = await (await api.post("/api/jobs", { data: { query: "backend", resumeText } })).json();
  expect(result.jobs.map((job: { title: string }) => job.title)).toEqual(["Backend Engineer"]);
  expect(result.jobs[0].url).toBe("https://remotive.com/job/1");
  expect(result.sources.filter((source: { ok: boolean }) => !source.ok).length).toBe(3);
  const board = await (await api.post("/api/jobs", { data: { boards: [{ source: "greenhouse", board: "exampleco" }] } })).json();
  expect(board.jobs[0].title).toBe("Platform Engineer");
});

test("does not read private addresses", async ({ playwright }) => {
  const api = await client(playwright);
  for (const url of ["http://127.0.0.1:5432/", "http://169.254.169.254/latest/meta-data/", "http://[::1]/", "file:///etc/passwd", "http://localhost:3100/api/system/health"]) {
    const response = await api.post("/api/parse-file/url", { data: { url } });
    expect(response.status(), url).toBeGreaterThanOrEqual(400);
    expect(await response.text()).not.toContain("root:");
  }
});

test("chats through the chosen agent and hides keys in errors", async ({ playwright }) => {
  const api = await client(playwright);
  const chat = await api.post("/api/copilot", { data: { agentId: "ats-resume-reviewer", messages: [{ role: "user", content: "Where do I start?" }], settings: good } });
  expect(chat.status()).toBe(200);
  const pieces = (await chat.text()).split("\n").filter((line) => line.startsWith("data: ")).map((line) => JSON.parse(line.slice(6)));
  expect(pieces.map((piece) => piece.text ?? "").join("")).toContain("the ledger project");
  expect(pieces.at(-1)).toMatchObject({ done: true, provider: "groq" });
  const wrong = await api.post("/api/providers/test", { data: { provider: "groq", apiKey: "test-key-wrong-12345" } });
  expect(await wrong.text()).not.toContain("test-key-wrong-12345");
  const none = await api.post("/api/copilot", { data: { messages: [{ role: "user", content: "Hello" }] } });
  expect(none.status()).toBe(503);
});

test("points out numbers the AI invented", async ({ playwright }) => {
  const api = await client(playwright);
  const response = await api.post("/api/resume/rewrite", { data: { text: resumeText, settings: good } });
  expect(response.status()).toBe(200);
  expect(JSON.stringify(await response.json())).toContain("97");
});

test("makes documents that open", async ({ playwright }) => {
  const api = await client(playwright);
  for (const [format, start] of [["pdf", "%PDF"], ["docx", "PK"]]) {
    const response = await api.post("/api/documents", { data: { kind: "markdown", format, title: "Letter", content: "# Hello\n\nA line with **bold** text." } });
    expect(response.status(), format).toBe(200);
    expect((await response.body()).subarray(0, start.length).toString()).toBe(start);
  }
});

test.describe("accounts", () => {
  test.skip(!process.env.DATABASE_URL, "needs a database");

  test("needs the right password", async ({ playwright }) => {
    const api = await client(playwright);
    const email = await signUp(api);
    expect((await (await api.get("/api/account")).json()).email).toBe(email);
    const other = await client(playwright);
    await signIn(other, email, "not the password");
    expect((await other.get("/api/account")).status()).toBe(401);
    expect((await other.post("/api/auth/register", { data: { name: "Someone", email, password: "another long password" } })).status()).toBe(409);
    await signIn(other, email, "another long password");
    expect((await other.get("/api/account")).status()).toBe(401);
  });

  test("keeps people out of each other's data", async ({ playwright }) => {
    const [first, second, nobody] = [await client(playwright), await client(playwright), await client(playwright)];
    await signUp(first);
    await signUp(second);
    const created = await first.post("/api/jobs/applications", { data: { company: "Example Payments", role: "Backend Engineer", status: "Applied" } });
    expect(created.status()).toBe(200);
    const { id } = await created.json();
    for (const api of [second, nobody]) {
      const code = api === nobody ? 401 : 404;
      expect((await api.patch(`/api/jobs/applications/${id}`, { data: { status: "Offer" } })).status()).toBe(code);
      expect((await api.delete(`/api/jobs/applications/${id}`)).status()).toBe(code);
    }
    expect(JSON.stringify(await (await second.get("/api/jobs/applications")).json())).not.toContain(id);
    expect((await first.patch(`/api/jobs/applications/${id}`, { data: { status: "Onsite", userId: "someone-else" } })).status()).toBeLessThan(500);
    expect(JSON.stringify(await (await first.get("/api/jobs/applications")).json())).toContain(id);
  });

  test("extension tokens reach applications only", async ({ playwright }) => {
    const owner = await client(playwright);
    await signUp(owner);
    const { token, id } = await (await owner.post("/api/account/tokens", { data: {} })).json();
    const extension = await client(playwright, { authorization: `Bearer ${token}`, origin: "chrome-extension://abcdefghijklmnopabcdefghijklmnop" });
    expect((await extension.post("/api/jobs/applications", { data: { company: "Example Co", role: "Engineer" } })).status()).toBe(200);
    expect((await extension.patch("/api/account", { data: { name: "Changed" } })).status()).toBeGreaterThanOrEqual(401);
    expect((await extension.get("/api/account/export")).status()).toBeGreaterThanOrEqual(401);
    expect((await extension.post("/api/account/tokens", { data: {} })).status()).toBeGreaterThanOrEqual(401);
    expect(JSON.stringify(await (await owner.get("/api/account/tokens")).json())).not.toContain(token);
    expect((await owner.delete(`/api/account/tokens/${id}`)).ok()).toBe(true);
    expect((await extension.get("/api/jobs/applications")).status()).toBe(401);
  });

  test("changing the password ends other sessions", async ({ playwright }) => {
    const [here, there] = [await client(playwright), await client(playwright)];
    const email = await signUp(here);
    await signIn(there, email);
    expect((await there.get("/api/account")).status()).toBe(200);
    expect((await here.put("/api/account/password", { data: { current: "wrong password", password: "a new long password" } })).status()).toBeGreaterThanOrEqual(400);
    expect((await here.put("/api/account/password", { data: { current: password, password: "a new long password" } })).ok()).toBe(true);
    expect((await there.get("/api/account")).status()).toBe(401);
  });

  test("export and delete really work", async ({ playwright }) => {
    const api = await client(playwright);
    const email = await signUp(api);
    await api.post("/api/jobs/applications", { data: { company: "Example Payments", role: "Engineer" } });
    const saved = await (await api.get("/api/account/export")).text();
    expect(saved).toContain("Example Payments");
    expect(saved).not.toMatch(/scrypt|hash/i);
    expect((await api.delete("/api/account", { data: { email: "wrong@example.com" } })).status()).toBe(400);
    expect((await api.delete("/api/account", { data: { email } })).ok()).toBe(true);
    expect((await api.get("/api/account")).status()).toBe(401);
    await signIn(api, email);
    expect((await api.get("/api/account")).status()).toBe(401);
  });
});
