import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { callSite, DEFAULT_SITE, EMPTY, loadSettings, saveSettings, siteOrigin, type Settings } from "./data";
import type { Details } from "./page";

const DETAILS: [keyof Details, string, string][] = [["firstName", "First name", "text"], ["lastName", "Last name", "text"], ["email", "Email", "email"], ["phone", "Phone", "tel"], ["location", "City", "text"], ["linkedin", "LinkedIn link", "url"], ["github", "GitHub link", "url"], ["website", "Website", "url"]];
const PROVIDERS = [["groq", "Groq"], ["gemini", "Google Gemini"], ["openai", "OpenAI"], ["anthropic", "Anthropic"], ["openrouter", "OpenRouter"], ["deepseek", "DeepSeek"], ["mistral", "Mistral"]];

function Options() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => void loadSettings().then(setSettings), []);
  if (!settings) return null;

  const set = (values: Partial<Settings>) => { setSettings({ ...settings, ...values }); setMessage(""); };
  const guard = async (work: () => Promise<string>) => {
    setError("");
    setMessage("");
    try {
      setMessage(await work());
    } catch (err) {
      setError((err as Error).message);
    }
  };
  /** Another site needs the person's permission, which Chrome asks for. */
  const allowSite = async () => {
    const origin = siteOrigin(settings.site || DEFAULT_SITE);
    if (origin !== DEFAULT_SITE && !(await chrome.permissions.request({ origins: [`${origin}/*`] }))) throw new Error("Chrome was not allowed to use that site.");
    return { ...settings, site: origin, token: settings.token.trim(), apiKey: settings.apiKey.trim() };
  };
  const save = () => guard(async () => {
    const next = await allowSite();
    await saveSettings(next);
    setSettings(next);
    if (!next.token) return "Saved.";
    const account = await callSite<{ name: string }>(next, "/api/account");
    return `Saved, and connected to the account of ${account.name}.`;
  });
  const upload = (file?: File) => guard(async () => {
    if (!file) return "";
    if (file.size > 4 * 1024 * 1024) throw new Error("The file is larger than 4 MB.");
    if (/\.(txt|md)$/i.test(file.name)) {
      set({ resumeText: await file.text() });
      return "The resume is read. Check the text, then save.";
    }
    const next = await allowSite();
    const form = new FormData();
    form.append("file", file);
    const response = await fetch(`${next.site}/api/parse-file`, { method: "POST", body: form, credentials: "omit" });
    const data = (await response.json().catch(() => ({}))) as { text?: string; error?: string };
    if (!response.ok || !data.text) throw new Error(data.error ?? "The file could not be read. Paste the text instead.");
    set({ resumeText: data.text });
    return "The resume is read. Check the text, then save.";
  });

  return (
    <main>
      <h1>Career Agents settings</h1>
      <p>Everything here stays in this browser. Your resume is sent to the site below only when you upload a PDF or Word file, or ask for a draft.</p>
      <form onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <section>
          <h2>Resume</h2>
          <label>Upload a file<input type="file" accept=".pdf,.docx,.txt,.md" onChange={(event) => void upload(event.target.files?.[0])} /></label>
          <label>Text<textarea rows={12} maxLength={100000} value={settings.resumeText} onChange={(event) => set({ resumeText: event.target.value })} /></label>
        </section>
        <section>
          <h2>Details for application forms</h2>
          <div className="grid">{DETAILS.map(([name, label, type]) => <label key={name}>{label}<input type={type} maxLength={300} value={settings.details[name]} onChange={(event) => set({ details: { ...settings.details, [name]: event.target.value } })} /></label>)}</div>
        </section>
        <section>
          <h2>Account</h2>
          <p>Optional. On the site, open Settings, then Account, and create a token. Saved jobs then show up in your applications.</p>
          <label>Token<input type="password" autoComplete="off" value={settings.token} onChange={(event) => set({ token: event.target.value })} /></label>
          <label>Site, which is your own computer unless you change it<input type="url" required value={settings.site} onChange={(event) => set({ site: event.target.value })} /></label>
        </section>
        <section>
          <h2>AI key</h2>
          <p>Optional. Drafts are better with one. Without it they come from a template.</p>
          <div className="grid"><label>Provider<select value={settings.provider} onChange={(event) => set({ provider: event.target.value })}>{PROVIDERS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label><label>API key<input type="password" autoComplete="off" value={settings.apiKey} onChange={(event) => set({ apiKey: event.target.value })} /></label></div>
        </section>
        {error && <p role="alert" className="error">{error}</p>}
        {message && <p role="status" className="notice">{message}</p>}
        <div className="row"><button className="main">Save</button><button type="button" className="quiet" onClick={() => { if (confirm("Delete your resume, details, keys and saved jobs from this browser?")) void chrome.storage.local.clear().then(() => { setSettings(EMPTY); setMessage("Deleted."); }); }}>Delete everything</button></div>
      </form>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Options />);
