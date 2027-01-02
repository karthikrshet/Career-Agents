import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { build, transform } from "esbuild";
import { JSDOM } from "jsdom";

/** Runs one function the way Chrome does: its source text alone, inside the page. */
const source = (await transform(await readFile(new URL("../src/page.ts", import.meta.url), "utf8"), { loader: "ts", format: "cjs", target: "chrome116" })).code;
const { readJob, fillForm } = (() => { const module = { exports: {} }; new Function("module", "exports", source)(module, module.exports); return module.exports; })();
function inPage(html, func, ...args) {
  const { window } = new JSDOM(html, { url: "https://jobs.example.com/openings/42?ref=mail", runScripts: "outside-only" });
  return { window, result: window.eval(`(${func.toString()})(...${JSON.stringify(args)})`) };
}

const posting = { "@context": "https://schema.org", "@graph": [{ "@type": "Organization", name: "Someone else" }, { "@type": "JobPosting", title: "Backend Engineer", hiringOrganization: { name: "Example Payments" }, jobLocation: [{ address: { addressLocality: "Bengaluru", addressCountry: { name: "India" } } }], baseSalary: { currency: "INR", value: { minValue: 2000000, maxValue: 3000000, unitText: "YEAR" } }, description: "<p>Python and PostgreSQL</p>" }] };

test("uses the page's own job data first", () => {
  const { result } = inPage(`<title>Jobs</title><link rel="canonical" href="https://jobs.example.com/openings/42"><script type="application/ld+json">{broken</script><script type="application/ld+json">${JSON.stringify(posting)}</script><h1>Apply now</h1>`, readJob);
  assert.deepEqual({ ...result }, { url: "https://jobs.example.com/openings/42", title: "Backend Engineer", company: "Example Payments", location: "Bengaluru, India", salary: "INR 2000000 - 3000000 per year", descriptionHtml: "<p>Python and PostgreSQL</p>", source: "job-data" });
});

test("reads a page without job data, without its menus and scripts", () => {
  const { result } = inPage(`<title>Careers</title><nav>Home Products</nav><main><div><h1> Data   Engineer </h1><p>${"We use Kafka and Spark every day. ".repeat(10)}</p><script>evil()</script><form>Apply here</form></div></main>`, readJob);
  assert.equal(result.title, "Data Engineer");
  assert.equal(result.company, "");
  assert.equal(result.source, "page");
  assert.match(result.descriptionHtml, /Kafka/);
  assert.doesNotMatch(result.descriptionHtml, /evil|Apply here|Products/);
});

test("does not pick a job from a list of many", () => {
  const { result } = inPage(`<h1>All jobs</h1><script type="application/ld+json">${JSON.stringify([posting["@graph"][1], posting["@graph"][1]])}</script>`, readJob);
  assert.equal(result.title, "All jobs");
});

const details = { firstName: "Asha", lastName: "Rao", email: "asha@example.com", phone: "+91 90000 00000", location: "Bengaluru", linkedin: "https://linkedin.com/in/asha", github: "https://github.com/asha", website: "" };

test("fills what it knows and leaves the rest alone", () => {
  const { window, result } = inPage(`<form>
    <label for="a">First Name *</label><input id="a"><label>Last name<input name="x1"></label>
    <input type="email" autocomplete="email"><input type="tel" aria-label="Phone number"><label>LinkedIn profile<input type="url" name="q7"></label>
    <label>Company name<input name="name_of_company"></label><label>Referrer's email<input type="email" name="ref"></label>
    <label>Preferred name<input name="first_name"></label><label>City<input name="city" value="Pune"></label>
    <label>Why do you want this job?<input name="email_reason"></label><label>Website<input name="site"></label><input type="password" name="email">
  </form>`, fillForm, details);
  const values = [...window.document.querySelectorAll("input")].map((field) => field.value);
  assert.deepEqual(values, ["Asha", "Rao", "asha@example.com", "+91 90000 00000", "https://linkedin.com/in/asha", "", "", "", "Pune", "", "", ""]);
  assert.deepEqual([...result.filled], ["First name", "Last name", "Email", "Phone", "LinkedIn"]);
});

test("tells frameworks about the new value", () => {
  const dom = new JSDOM('<label>Full name<input id="n"></label>', { runScripts: "outside-only" });
  dom.window.eval('window.seen = []; for (const name of ["input", "change"]) document.addEventListener(name, (event) => seen.push(name + ":" + event.target.value));');
  dom.window.eval(`(${fillForm.toString()})(${JSON.stringify(details)})`);
  assert.deepEqual([...dom.window.seen], ["input:Asha Rao", "change:Asha Rao"]);
});

test("the sites and the spreadsheet are safe", async () => {
  const { outputFiles } = await build({ entryPoints: [new URL("../src/data.ts", import.meta.url).pathname], bundle: true, write: false, format: "esm" });
  const { siteOrigin, toCsv } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`);
  assert.equal(siteOrigin("https://careers.example.com/settings"), "https://careers.example.com");
  assert.equal(siteOrigin("http://localhost:3000/"), "http://localhost:3000");
  for (const bad of ["http://example.com", "javascript:alert(1)", "nothing"]) assert.throws(() => siteOrigin(bad));
  assert.match(toCsv([{ company: "=HYPERLINK(1)", role: 'A "B"', status: "", location: "", salary: "", url: "", notes: "", savedAt: "2026-12-24T00:00:00Z" }]), /"'=HYPERLINK\(1\)","A ""B"""/);
});

test("moves people away from the site that is closed", async () => {
  const { outputFiles } = await build({ entryPoints: [new URL("../src/data.ts", import.meta.url).pathname], bundle: true, write: false, format: "esm" });
  const { loadSettings, DEFAULT_SITE } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}#settings`);
  const load = async (settings) => {
    globalThis.chrome = { storage: { local: { get: async () => ({ settings }) } } };
    try { return await loadSettings(); } finally { delete globalThis.chrome; }
  };
  const moved = await load({ site: "https://career-agents.vercel.app", token: "old", resumeText: "My resume" });
  assert.deepEqual([moved.site, moved.token, moved.resumeText], [DEFAULT_SITE, "", "My resume"]);
  const own = await load({ site: "https://careers.example.com", token: "mine" });
  assert.deepEqual([own.site, own.token], ["https://careers.example.com", "mine"]);
  assert.equal((await load(undefined)).site, DEFAULT_SITE);
});

test("asks for no more than it needs", async () => {
  const manifest = JSON.parse(await readFile(new URL("../static/manifest.json", import.meta.url), "utf8"));
  assert.deepEqual(manifest.host_permissions, ["http://localhost/*"]);
  assert.equal(manifest.content_scripts, undefined);
});
