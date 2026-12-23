import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

const resume = `Asha Rao
asha@example.com | github.com/octo-test

Summary
Backend engineer who builds payment systems.

Experience
Backend Engineer, Example Bank, 2021 - 2024
- Built a ledger service in Python and PostgreSQL that handles 4,000 payments a day
- Responsible for the release process

Skills
Python, PostgreSQL, Docker

Education
BSc Computer Science, Example University, 2021`;

async function addKey(page: Page) {
  await page.goto("/settings");
  await page.getByLabel("Groq API key").fill("test-key-good");
  await page.getByRole("button", { name: "Save and test" }).click();
  await expect(page.getByText(/^Works:/)).toBeVisible();
}
async function checkResume(page: Page) {
  await page.goto("/resume");
  await page.locator('input[type="file"]').setInputFiles({ name: "asha.txt", mimeType: "text/plain", buffer: Buffer.from(resume) });
  await expect(page.getByText("asha.txt, for")).toBeVisible({ timeout: 15_000 });
}

test("resume: upload, score, rewrite and download", async ({ page }) => {
  await addKey(page);
  await checkResume(page);
  await page.screenshot({ path: "test-results/resume.png", fullPage: true });
  await page.reload();
  await page.getByRole("tab", { name: /^Bullets/ }).click();
  await expect(page.getByText("Responsible for the release process").first()).toBeVisible();
  await page.getByRole("button", { name: /download|export/i }).first().click();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name: /PDF/ }).click()]);
  expect((await readFile(await file.path())).subarray(0, 4).toString()).toBe("%PDF");
  await page.getByRole("tab", { name: "Rewrite with AI" }).click();
  await page.getByRole("button", { name: /rewrite/i }).first().click();
  await expect(page.getByText("97").first()).toBeVisible();
  await page.screenshot({ path: "test-results/resume-ai.png", fullPage: true });
});

test("jobs: search, save, draft a letter and track it", async ({ page }) => {
  await checkResume(page);
  await page.goto("/jobs");
  await page.getByLabel("Job title or skill").fill("backend engineer");
  await page.getByRole("button", { name: "Search", exact: true }).last().click();
  await expect(page.getByRole("heading", { name: "Backend Engineer" }).first()).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: "test-results/jobs.png", fullPage: true });
  await page.getByRole("button", { name: /^save/i }).first().click();
  await page.goto("/tracker");
  await expect(page.getByText("Example Payments").first()).toBeVisible();
  await page.screenshot({ path: "test-results/tracker.png", fullPage: true });
  await page.goto("/dashboard");
  await expect(page.getByText("Example Payments").first()).toBeVisible();
  await page.screenshot({ path: "test-results/dashboard.png", fullPage: true });
});

test("interview: answer and get feedback, without AI and with it", async ({ page }) => {
  for (const ai of [false, true]) {
    if (ai) await addKey(page);
    await page.goto("/interview");
    await page.getByRole("button", { name: /start/i }).first().click();
    const answer = page.getByRole("textbox").first();
    const feedback = page.getByText(ai ? "A good base." : /Checked for length/).first();
    for (let i = 0; i < 12 && !(await feedback.isVisible()); i++) {
      if (await answer.isVisible().catch(() => false)) await answer.fill("At Example Bank our payments failed twice a week. I added retries with an idempotency key, and failures fell by 80 percent within a month.");
      await page.getByRole("button", { name: /next|finish|feedback/i }).first().click();
      await page.waitForTimeout(400);
    }
    await expect(feedback).toBeVisible();
    await page.screenshot({ path: `test-results/interview-${ai ? "ai" : "rules"}.png`, fullPage: true });
  }
});

test("coding: JavaScript, TypeScript and Python run the real tests", async ({ page }) => {
  test.setTimeout(120_000);
  const editor = page.locator(".cm-content");
  const run = async (language: string, code: string) => {
    await page.getByLabel("Language").selectOption(language);
    await editor.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText(code);
    await page.getByRole("button", { name: "Run tests" }).click();
  };
  await page.goto("/playground?problem=stairs");
  await run("javascript", "function waysToClimb(steps) { return steps; }");
  await expect(page.getByText(/^[1-4] of \d tests pass$/)).toBeVisible();
  await page.screenshot({ path: "test-results/coding-fail.png", fullPage: true });
  await run("typescript", "function waysToClimb(steps: number): number { const ways: number[] = [1, 1, 2]; for (let i = 3; i <= steps; i++) ways[i] = ways[i - 1] + ways[i - 2] + ways[i - 3]; return ways[steps]; }");
  await expect(page.getByText(/^(\d) of \1 tests pass$/)).toBeVisible();
  await expect(page.getByLabel("Solved")).toBeVisible();
  await run("python", "def ways_to_climb(steps):\n    a, b, c = 1, 1, 2\n    for _ in range(steps):\n        a, b, c = b, c, a + b + c\n    print('done')\n    return a\n");
  await expect(page.getByText(/^(\d) of \1 tests pass$/)).toBeVisible({ timeout: 60_000 });
  await run("javascript", "function waysToClimb() { while (true) {} }");
  await expect(page.getByRole("alert").first()).toBeVisible({ timeout: 30_000 });
  await run("javascript", "function waysToClimb( {");
  await expect(page.getByRole("alert").first()).toContainText(/SyntaxError|Unexpected/);
});

test("chat: streams an answer and never runs code from it", async ({ page }) => {
  await addKey(page);
  await page.goto("/copilot");
  await page.getByPlaceholder("Ask a question").fill("Where do I start?");
  await page.keyboard.press("Enter");
  await expect(page.getByText("the ledger project")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { hacked?: boolean }).hacked)).toBeUndefined();
  await page.screenshot({ path: "test-results/chat.png" });
  await page.reload();
  await expect(page.getByText("the ledger project")).toBeVisible();
});

test("GitHub and LinkedIn checks", async ({ page }) => {
  await page.goto("/github");
  await page.getByRole("textbox").first().fill("octo-test");
  await page.getByRole("button", { name: /check/i }).first().click();
  await expect(page.getByText("ledger").first()).toBeVisible();
  await page.screenshot({ path: "test-results/github.png", fullPage: true });
  await page.getByRole("textbox").first().fill("nobody-here");
  await page.getByRole("button", { name: /check/i }).first().click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await page.goto("/linkedin");
  await page.getByRole("textbox").first().fill("Asha Rao\nBackend engineer at Example Bank\nAbout\nI build payment systems in Python and PostgreSQL. I like clear code.\nExperience\nBackend Engineer\nExample Bank");
  await page.getByRole("button", { name: /check/i }).first().click();
  await expect(page.getByText(/of 100|\/ ?100/).first()).toBeVisible();
});

test("settings: a wrong key says so, and a backup comes back", async ({ page }) => {
  await page.goto("/settings");
  await page.getByLabel("Groq API key").fill("test-key-wrong");
  await page.getByRole("button", { name: "Save and test" }).click();
  await expect(page.getByText("Does not work")).toBeVisible();
  await page.getByLabel("Name", { exact: true }).fill("Asha Rao");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save a backup" }).click()]);
  const backup = await readFile(await file.path(), "utf8");
  expect(backup).not.toContain("test-key-wrong");
  page.on("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Delete everything here" }).click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("");
  await page.locator('input[type="file"]').setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(backup) });
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Asha Rao");
});

test("account: sign up, sync applications to a second browser, sign out", async ({ page, browser }) => {
  test.skip(!process.env.DATABASE_URL, "needs a database");
  const email = `person-${Date.now()}@example.com`;
  await page.goto("/login?next=/tracker");
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Name").fill("Asha Rao");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("three green boats");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/tracker");
  await page.getByRole("button", { name: /^Add/ }).first().click();
  await page.getByLabel("Company").fill("Example Payments");
  await page.getByLabel("Job title").fill("Backend Engineer");
  await page.getByRole("dialog").getByRole("button", { name: /save|add/i }).last().click();
  await expect(page.getByText("Example Payments").first()).toBeVisible();
  await page.waitForTimeout(2500);

  const other = await (await browser.newContext()).newPage();
  await other.goto("http://localhost:3100/login?next=/tracker");
  await other.getByLabel("Email").fill(email);
  await other.getByLabel("Password").fill("three green boats");
  await other.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(other.getByText("Example Payments").first()).toBeVisible({ timeout: 10_000 });

  await page.goto("/settings#account");
  await page.getByRole("button", { name: "Create a token" }).click();
  await expect(page.getByText(/^ca_/)).toBeVisible();
  await page.screenshot({ path: "test-results/account.png", fullPage: true });
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/");
});
