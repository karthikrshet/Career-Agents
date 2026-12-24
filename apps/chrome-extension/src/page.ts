/**
 * Functions that run inside the page. Chrome sends their source text to the page, so each one
 * must work alone: no imports, and nothing from outside the function.
 */

export interface RawJob {
  url: string;
  title: string;
  company: string;
  location: string;
  salary: string;
  descriptionHtml: string;
  /** Where it was found: the page's own job data is the most reliable. */
  source: "job-data" | "site" | "page" | "selection";
}

export function readJob(): RawJob {
  const text = (value: unknown): string => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");
  const first = (selectors: string[]): Element | null => {
    for (const selector of selectors) {
      const found = document.querySelector(selector);
      if (found?.textContent?.trim()) return found;
    }
    return null;
  };
  const url = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href || location.href;
  const pageUrl = /^https?:/.test(url) ? url : location.href;

  const selected = String(getSelection() ?? "").trim();
  const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>");

  const postings: Record<string, unknown>[] = [];
  const collect = (value: unknown, depth: number) => {
    if (!value || typeof value !== "object" || depth > 5) return;
    if (Array.isArray(value)) return value.forEach((item) => collect(item, depth + 1));
    const item = value as Record<string, unknown>;
    if ([item["@type"]].flat().includes("JobPosting")) postings.push(item);
    collect(item["@graph"], depth + 1);
  };
  document.querySelectorAll('script[type="application/ld+json"]').forEach((node) => {
    try {
      collect(JSON.parse(node.textContent ?? ""), 0);
    } catch {
      // Broken data on the page. The visible text is used instead.
    }
  });
  // List pages carry many postings, and none of them is "the" job.
  const data = postings.length === 1 ? postings[0] : undefined;

  const place = (value: unknown): string => {
    const address = ((value as { address?: unknown })?.address ?? value) as Record<string, unknown> | string | undefined;
    if (typeof address === "string") return text(address);
    const country = address?.addressCountry as { name?: unknown } | string | undefined;
    return [address?.addressLocality, address?.addressRegion, typeof country === "object" ? country?.name : country].map(text).filter(Boolean).join(", ");
  };
  const pay = data?.baseSalary as { currency?: unknown; value?: { minValue?: unknown; maxValue?: unknown; value?: unknown; unitText?: unknown } } | undefined;
  const amounts = [pay?.value?.minValue, pay?.value?.maxValue].filter((item) => Number(item) > 0);
  const amount = amounts.length ? amounts.join(" - ") : Number(pay?.value?.value) > 0 ? String(pay?.value?.value) : "";
  const salary = amount ? [text(pay?.currency), amount, pay?.value?.unitText ? `per ${text(pay.value.unitText).toLowerCase()}` : ""].filter(Boolean).join(" ") : "";

  const title = first([".job-details-jobs-unified-top-card__job-title", ".top-card-layout__title", ".jobsearch-JobInfoHeader-title", '[data-automation-id="jobPostingHeader"]', '[data-ui="job-title"]', ".posting-headline h2", ".app-title", "main h1", "h1"]);
  const company = first([".job-details-jobs-unified-top-card__company-name", ".topcard__org-name-link", '[data-company-name="true"]', '[data-testid="inlineHeader-companyName"]', ".company-name", '[itemprop="hiringOrganization"]']);
  const where = first([".topcard__flavor--bullet", '[data-testid="job-location"]', '[data-testid="inlineHeader-companyLocation"]', '[data-automation-id="locations"]', ".posting-categories .location", ".job__location", ".location"]);
  const body = first([".jobs-description__content", ".show-more-less-html__markup", "#jobDescriptionText", '[data-automation-id="jobPostingDescription"]', '[data-ui="job-description"]', '[data-qa="job-description"]', ".posting-page .content", "#content .job__description", ".job__description", ".job-description", "#job-description", '[itemprop="description"]']);

  // Without known markup: the smallest block that holds most of the text of the main part.
  let block: Element = document.querySelector("main, [role=main], article") ?? document.body;
  if (!body) {
    for (let next: Element | undefined = block; next; ) {
      block = next;
      const size: number = block.textContent?.length ?? 0;
      next = [...block.children].find((child) => !/^(SCRIPT|STYLE|NAV|HEADER|FOOTER)$/.test(child.tagName) && (child.textContent?.length ?? 0) > size * 0.8);
    }
  }
  const copy = (body ?? block).cloneNode(true) as Element;
  copy.querySelectorAll("script, style, noscript, svg, nav, header, footer, form, button, iframe").forEach((node) => node.remove());

  const siteName = document.querySelector<HTMLMetaElement>('meta[property="og:site_name"]')?.content;
  return {
    url: pageUrl,
    title: text(data?.title) || text(title?.textContent) || text(document.title),
    company: text((data?.hiringOrganization as { name?: unknown })?.name) || text(company?.textContent) || text(siteName),
    location: [data?.jobLocation].flat().map(place).filter(Boolean).slice(0, 3).join("; ") || (data?.jobLocationType === "TELECOMMUTE" ? "Remote" : "") || text(where?.textContent),
    salary,
    descriptionHtml: (selected.length > 200 ? escape(selected) : text(data?.description) ? String(data?.description) : copy.innerHTML).slice(0, 200_000),
    source: selected.length > 200 ? "selection" : data?.description ? "job-data" : body ? "site" : "page",
  };
}

export interface Details {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  website: string;
}

/** Fills empty fields it recognises. It never overwrites, never submits, and leaves every other question alone. */
export function fillForm(details: Details): { filled: string[] } {
  const full = `${details.firstName} ${details.lastName}`.trim();
  const rules: [name: string, value: string, autocomplete: string, words: RegExp][] = [
    ["First name", details.firstName, "given-name", /\b(first|given)[\s_-]*name\b/],
    ["Last name", details.lastName, "family-name", /\b(last|family)[\s_-]*name\b|\bsurname\b/],
    ["Email", details.email, "email", /\be-?mail\b/],
    ["Phone", details.phone, "tel", /\b(phone|mobile|telephone)\b/],
    ["LinkedIn", details.linkedin, "", /\blinked ?in\b/],
    ["GitHub", details.github, "", /\bgit ?hub\b/],
    ["Website", details.website, "url", /\b(website|portfolio|personal site)\b/],
    ["Location", details.location, "", /\b(current )?(location|city)\b/],
    ["Name", full, "name", /^(your |full |legal )*name\b/],
  ];
  // Questions about somebody or something else must not get the person's own details.
  const other = /\b(company|employer|manager|recruiter|reference|referr\w*|emergency|school|university|college|preferred|user|login|search|coupon|card|confirm|password)\b/;
  const filled: string[] = [];
  const fields = document.querySelectorAll<HTMLInputElement>('input:not([type]), input[type="text"], input[type="email"], input[type="tel"], input[type="url"]');
  for (const field of fields) {
    if (field.value || field.disabled || field.readOnly || field.closest('[role="search"], nav, [aria-hidden="true"]') || field.getAttribute("role") === "combobox") continue;
    const labelled = (field.getAttribute("aria-labelledby") ?? "").split(/\s+/).filter(Boolean).map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
    const shown = [...(field.labels ?? [])].map((label) => label.textContent ?? "").join(" ") || field.getAttribute("aria-label") || labelled || field.placeholder;
    const plain = (value: string) => value.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/[_\-*:()[\].]+/g, " ").replace(/\s+/g, " ").trim();
    const [label, code] = [plain(shown), plain(`${field.name} ${field.id}`)];
    const known = field.autocomplete.split(" ").at(-1) ?? "";
    const rule = rules.find(([, , autocomplete]) => autocomplete && autocomplete === known)
      ?? (other.test(label) ? undefined : rules.find(([, , , words]) => words.test(label)) ?? (label || other.test(code) ? undefined : rules.find(([, , , words]) => words.test(code))));
    if (!rule?.[1] || filled.includes(rule[0])) continue;
    // Frameworks watch the browser's own setter, so the value has to go through it.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(field, rule[1]);
    for (const name of ["input", "change", "blur"]) field.dispatchEvent(new Event(name, { bubbles: name !== "blur" }));
    filled.push(rule[0]);
  }
  return { filled };
}
