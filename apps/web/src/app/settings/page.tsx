"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { signIn, signOut } from "next-auth/react";
import { Download, ExternalLink, KeyRound, LogOut, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { CopyButton } from "@/components/app/copy-button";
import { Busy, ErrorNote, Field, Page, Panel, Tag, inputClass } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/hooks/use-account";
import { useRequest } from "@/hooks/use-request";
import { api } from "@/lib/api";
import { EXTERNAL } from "@/lib/nav";
import { PROVIDERS, type Provider } from "@/lib/providers";
import { exportData, readBackup, useStore, type Theme } from "@/lib/store";
import { download, formatDate, today } from "@/lib/utils";

export default function SettingsPage() {
  return (
    <Page title="Settings">
      <div className="space-y-4"><ProfilePanel /><AiPanel /><AppearancePanel /><AccountPanel /><DataPanel /></div>
    </Page>
  );
}

function ProfilePanel() {
  const { profile, setProfile } = useStore();
  const field = (name: keyof typeof profile, label: string, placeholder = "") => <Field label={label}><input className={inputClass} value={profile[name]} placeholder={placeholder} maxLength={200} onChange={(event) => setProfile({ [name]: event.target.value })} /></Field>;
  return <Panel title="You" description="Used to fill in forms on the other pages."><div className="grid gap-4 sm:grid-cols-2">{field("name", "Name")}{field("targetRole", "Role you want", "Backend engineer")}{field("targetCompany", "Company you want")}{field("githubUsername", "GitHub username")}</div></Panel>;
}

interface Health {
  healthy: boolean;
  error?: string;
  latencyMs: number;
  model?: string;
  models: string[];
}

function AiPanel() {
  const { ai, setAi } = useStore();
  const [shared, setShared] = useState<boolean | null>(null);
  const [editing, setEditing] = useState(ai.provider || Object.keys(ai.keys)[0] || "groq");
  useEffect(() => {
    api<{ features: { sharedAi: boolean } }>("/api/system/health").then((data) => setShared(data.features.sharedAi)).catch(() => setShared(null));
  }, []);
  const provider = PROVIDERS.find((item) => item.id === editing) ?? PROVIDERS[0];
  const configured = PROVIDERS.filter((item) => ai.keys[item.id] || (item.local && ai.provider === item.id));

  return (
    <Panel title="AI provider" description="Chat, rewrites and interview feedback need one. Scores, job search and coding tests do not.">
      <div className="space-y-5">
        {shared !== null && <p className="text-sm">{shared ? "This site has a shared AI key with a daily limit. Add your own key for more." : "This site has no shared AI key, so add your own. Groq and Google Gemini have free plans."}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Provider"><select className={inputClass} value={editing} onChange={(event) => setEditing(event.target.value)}>{PROVIDERS.map((item) => <option key={item.id} value={item.id}>{item.label}{ai.keys[item.id] ? " (key saved)" : ""}</option>)}</select></Field>
          <Field label="Use first"><select className={inputClass} value={ai.provider} onChange={(event) => setAi({ provider: event.target.value })}><option value="">Automatic</option>{configured.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}{ai.provider && !configured.some((item) => item.id === ai.provider) && <option value={ai.provider}>{ai.provider}</option>}</select></Field>
        </div>
        <ProviderForm key={provider.id} provider={provider} />
        <details><summary className="cursor-pointer text-sm text-muted-foreground">More options</summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label={`Creativity: ${ai.temperature}`} hint="Lower answers are more predictable."><input type="range" min={0} max={1.5} step={0.1} className="w-full accent-primary" value={ai.temperature} onChange={(event) => setAi({ temperature: Number(event.target.value) })} /></Field>
            <Field label="Longest answer (tokens)"><input type="number" min={256} max={32000} step={256} className={inputClass} value={ai.maxTokens} onChange={(event) => setAi({ maxTokens: Math.min(32000, Math.max(64, Math.round(Number(event.target.value) || 4096))) })} /></Field>
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" className="size-4 accent-primary" checked={ai.fallback} onChange={(event) => setAi({ fallback: event.target.checked })} /> When a provider fails, try the next one with a key</label>
          </div>
        </details>
      </div>
    </Panel>
  );
}

function ProviderForm({ provider }: { provider: Provider }) {
  const { ai, setAi } = useStore();
  const [key, setKey] = useState(ai.keys[provider.id] ?? "");
  const [url, setUrl] = useState(ai.baseUrls[provider.id] ?? "");
  const [model, setModel] = useState(ai.models[provider.id] ?? "");
  const [health, setHealth] = useState<Health | null>(null);
  const { busy, error, run } = useRequest();

  const save = () => {
    const change = (values: Record<string, string>, value: string) => {
      const next = { ...values, [provider.id]: value.trim() };
      if (!value.trim()) delete next[provider.id];
      return next;
    };
    setAi({ keys: change(ai.keys, key), baseUrls: change(ai.baseUrls, url), models: change(ai.models, model), ...(provider.local ? { provider: provider.id } : {}) });
  };
  const test = () => run("Testing", async (signal) => setHealth(await api<Health>("/api/providers/test", { signal, body: { provider: provider.id, apiKey: key, baseUrl: url, model } })));

  return (
    <form className="space-y-4 rounded-lg border p-4" onSubmit={(event) => { event.preventDefault(); save(); toast.success(`${provider.label} saved in this browser`); void test(); }}>
      {!provider.local && <Field label={`${provider.label} API key`} hint={<>Saved in this browser, and sent to this site only to forward your requests. {provider.keyUrl && <a className="inline-flex items-center gap-1 text-primary underline" href={provider.keyUrl} {...EXTERNAL}>Get a key <ExternalLink className="size-3" aria-hidden /></a>}</>}><input className={inputClass} type="password" autoComplete="off" spellCheck={false} value={key} onChange={(event) => setKey(event.target.value)} /></Field>}
      {provider.needsUrl && <Field label="Address" hint={provider.local ? "Works when you run this site on your own computer." : "Your resource's address, for example https://name.openai.azure.com"}><input className={inputClass} type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder={provider.id === "ollama" ? "http://localhost:11434/v1" : provider.id === "lmstudio" ? "http://localhost:1234/v1" : "https://"} /></Field>}
      <Field label="Model" hint="Leave empty to use the provider's current default."><input className={inputClass} list={`models-${provider.id}`} spellCheck={false} value={model} onChange={(event) => setModel(event.target.value)} placeholder={health?.model ?? "Default"} /><datalist id={`models-${provider.id}`}>{health?.models.map((name) => <option key={name} value={name} />)}</datalist></Field>
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={Boolean(busy)}>Save and test</Button>
        {ai.keys[provider.id] && <Button type="button" variant="ghost" onClick={() => { const { [provider.id]: _removed, ...keys } = ai.keys; setAi({ keys, provider: ai.provider === provider.id ? "" : ai.provider }); setKey(""); setHealth(null); }}><Trash2 aria-hidden /> Remove key</Button>}
        {busy && <Busy>{busy}…</Busy>}
        {health && !busy && (health.healthy ? <Tag tone="good">Works: {health.model}, {health.latencyMs} ms</Tag> : <Tag tone="bad">Does not work</Tag>)}
      </div>
      <ErrorNote>{error || (health && !health.healthy ? health.error : "")}</ErrorNote>
    </form>
  );
}

function AppearancePanel() {
  const { theme, setTheme, analytics, setAnalytics } = useStore();
  return (
    <Panel title="App">
      <div className="space-y-4">
        <Field label="Theme" className="max-w-xs"><select className={inputClass} value={theme} onChange={(event) => setTheme(event.target.value as Theme)}><option value="dark">Dark</option><option value="light">Light</option><option value="system">Same as my device</option></select></Field>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 size-4 accent-primary" checked={analytics} onChange={(event) => setAnalytics(event.target.checked)} /><span>Count which features I use<span className="block text-muted-foreground">Sends the feature name and page. No text, name or address.</span></span></label>
      </div>
    </Panel>
  );
}

interface Token {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string;
}

function AccountPanel() {
  const { user, config, loaded } = useAccount();
  const [tokens, setTokens] = useState<Token[]>([]);
  const [token, setToken] = useState("");
  const [passwords, setPasswords] = useState({ current: "", next: "" });
  const [confirmation, setConfirmation] = useState("");
  const { busy, error, run } = useRequest();
  useEffect(() => {
    if (user) api<Token[]>("/api/account/tokens").then(setTokens).catch(() => {});
  }, [user]);

  if (!loaded) return <Panel title="Account"><Busy>Loading…</Busy></Panel>;
  if (!config.accounts) return <section id="account"><Panel title="Account" description="This site has no accounts. Everything is kept in this browser." /></section>;
  if (!user) return <section id="account"><Panel title="Account" description="Keep your applications in an account, and connect the browser extension." actions={<Button asChild size="sm"><Link href="/login?next=/settings">Sign in</Link></Button>} /></section>;
  return (
    <section id="account">
      <Panel title="Account" description={`${user.name}, ${user.email}`} actions={<Button size="sm" variant="outline" onClick={() => void signOut({ callbackUrl: "/" })}><LogOut aria-hidden /> Sign out</Button>}>
        <div className="space-y-6">
          <div className="space-y-3">
            <h3 className="font-medium">Browser extension</h3>
            <p className="text-sm text-muted-foreground">Create a token and paste it in the extension. It can read your name and email address, and read and change your applications.</p>
            {token && <div className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 p-3"><code className="min-w-0 flex-1 break-all text-sm">{token}</code><CopyButton text={token} /><p className="w-full text-sm">Copy it now. It is not shown again.</p></div>}
            <ul className="divide-y text-sm">{tokens.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span>{item.name}<span className="block text-muted-foreground">{item.lastUsedAt ? `Last used ${formatDate(item.lastUsedAt)}` : "Never used"}, ends {formatDate(item.expiresAt)}</span></span><Button size="sm" variant="ghost" onClick={() => void run("Deleting", async () => { await api(`/api/account/tokens/${item.id}`, { method: "DELETE" }); setTokens((list) => list.filter((other) => other.id !== item.id)); })}>Delete</Button></li>)}</ul>
            <Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => void run("Creating", async () => { const { token: value, ...created } = await api<Token & { token: string }>("/api/account/tokens", { body: {} }); setToken(value); setTokens((list) => [created, ...list]); })}><KeyRound aria-hidden /> Create a token</Button>
          </div>
          <form className="space-y-3 border-t pt-5" onSubmit={(event) => { event.preventDefault(); void run("Saving", async () => { await api("/api/account/password", { method: "PUT", body: { current: passwords.current, password: passwords.next } }); await signIn("credentials", { email: user.email, password: passwords.next, redirect: false }); setPasswords({ current: "", next: "" }); toast.success("Password changed. Other devices are signed out."); }); }}>
            <h3 className="font-medium">Password</h3>
            <div className="grid gap-4 sm:grid-cols-2"><Field label="Current password" hint="Leave empty if you only sign in with GitHub, Google or LinkedIn."><input className={inputClass} type="password" autoComplete="current-password" value={passwords.current} onChange={(event) => setPasswords({ ...passwords, current: event.target.value })} /></Field><Field label="New password" hint="At least 10 characters."><input className={inputClass} type="password" autoComplete="new-password" required minLength={10} value={passwords.next} onChange={(event) => setPasswords({ ...passwords, next: event.target.value })} /></Field></div>
            <Button size="sm" variant="outline" disabled={Boolean(busy)}>Change password</Button>
          </form>
          <div className="space-y-3 border-t pt-5">
            <h3 className="font-medium">Your account data</h3>
            <Button asChild size="sm" variant="outline"><a href="/api/account/export" download><Download aria-hidden /> Download</a></Button>
            <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void run("Deleting", async () => { await api("/api/account", { method: "DELETE", body: { email: confirmation } }); await signOut({ callbackUrl: "/" }); }); }}>
              <Field label="Delete account" hint={`Deletes the account and all applications stored in it. This cannot be undone. Type ${user.email} to confirm.`} className="max-w-md"><input className={inputClass} autoComplete="off" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></Field>
              <Button size="sm" variant="destructive" disabled={confirmation.trim().toLowerCase() !== user.email || Boolean(busy)}><Trash2 aria-hidden /> Delete account</Button>
            </form>
          </div>
          <ErrorNote>{error}</ErrorNote>
        </div>
      </Panel>
    </section>
  );
}

function DataPanel() {
  const { restore, reset } = useStore();
  const input = useRef<HTMLInputElement>(null);
  const load = async (file?: File) => {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text()) as { app?: string; data?: unknown };
      if (data.app !== "career-agents" || !data.data) throw new Error();
      if (!window.confirm("Replace everything saved in this browser with this backup?")) return;
      restore(readBackup(data.data));
      toast.success("Backup restored");
    } catch {
      toast.error("This is not a Career Agents backup.");
    }
  };
  return (
    <Panel title="Data in this browser" description="Resume, scores, chats and applications are saved here. Clearing your browser data deletes them, so keep a backup.">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => download(JSON.stringify({ app: "career-agents", savedAt: new Date().toISOString(), data: exportData() }, null, 2), `career-agents-${today()}.json`, "application/json")}><Download aria-hidden /> Save a backup</Button>
        <Button size="sm" variant="outline" onClick={() => input.current?.click()}><Upload aria-hidden /> Restore a backup</Button>
        <input ref={input} type="file" accept="application/json" className="hidden" onChange={(event) => { void load(event.target.files?.[0]); event.target.value = ""; }} />
        <Button size="sm" variant="ghost" className="text-destructive" onClick={() => { if (window.confirm("Delete everything saved in this browser, including API keys? This cannot be undone.")) { reset(); toast.success("Deleted"); } }}><Trash2 aria-hidden /> Delete everything here</Button>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">Backups do not contain API keys.</p>
    </Panel>
  );
}
