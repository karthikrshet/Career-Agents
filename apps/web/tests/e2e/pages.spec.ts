import { expect, test } from "@playwright/test";
import { APP_ROUTES } from "../../src/lib/nav";

const pages = ["/", "/login", "/docs", "/about", "/privacy", "/terms", ...APP_ROUTES];

for (const theme of ["dark", "light"]) {
  test(`every page works in the ${theme} theme`, async ({ page }) => {
    test.setTimeout(120_000);
    const problems: string[] = [];
    page.on("console", (message) => message.type() === "error" && problems.push(`${page.url()}: ${message.text()}`));
    page.on("pageerror", (error) => problems.push(`${page.url()}: ${error.message}`));
    await page.goto("/settings");
    await page.getByLabel("Theme").selectOption(theme);
    for (const path of pages) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      await expect(page.locator("h1, h2").first(), path).toBeVisible();
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(extra, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
      const unnamed = await page.locator("button:visible, a:visible, input:visible, select:visible, textarea:visible").evaluateAll((nodes) =>
        nodes.filter((node) => {
          const field = node as HTMLInputElement;
          return !(node.getAttribute("aria-label") || node.getAttribute("aria-labelledby") || node.textContent?.trim() || field.labels?.length || node.getAttribute("title") || node.querySelector("img[alt]"));
        }).map((node) => node.outerHTML.slice(0, 120)));
      expect(unnamed, `${path} has controls without a name`).toEqual([]);
    }
    expect(problems).toEqual([]);
  });
}

test("old addresses still lead somewhere", async ({ page }) => {
  for (const path of ["/careers", "/pricing", "/blog", "/workflows", "/templates", "/security", "/roadmap"]) expect((await page.goto(path))?.status(), path).toBe(200);
  expect((await page.goto("/not-a-page"))?.status()).toBe(404);
});
