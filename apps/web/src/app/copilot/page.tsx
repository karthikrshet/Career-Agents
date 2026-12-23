"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bot, MessageSquarePlus, Paperclip, Pin, RotateCcw, Search, Send, Square, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { CopyButton } from "@/components/app/copy-button";
import { DownloadMenu } from "@/components/app/download-menu";
import { Markdown } from "@/components/app/markdown";
import { ErrorNote, inputClass } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { useReady } from "@/hooks/use-ready";
import { aiSettings, api, RequestError, streamAnswer, track } from "@/lib/api";
import { useStore } from "@/lib/store";
import type { Chat, ChatMessage } from "@/lib/types";
import { cn, newId, timeAgo } from "@/lib/utils";

interface AgentInfo {
  id: string;
  name: string;
  description: string;
}

const STARTERS = ["Which three things should I fix on my resume first?", "Write a 30-day plan to prepare for a backend interview.", "How do I answer the salary question?", "Review this message to a recruiter:"];

export default function CopilotPage() {
  const ready = useReady();
  return <Suspense>{ready && <Copilot />}</Suspense>;
}

/** What the agent may know: only what the person saved here, and only when the box is ticked. */
function savedContext(): string {
  const { profile, resume, github, applications } = useStore.getState();
  return [
    profile.targetRole && `Target role: ${profile.targetRole}`, profile.targetCompany && `Target company: ${profile.targetCompany}`,
    resume && `Resume (${resume.report.overallScore} of 100):\n${resume.text.slice(0, 20_000)}`,
    github && `GitHub @${github.profile.username}: ${github.profile.repos.slice(0, 6).map((repo) => `${repo.name} (${repo.language ?? "no language"}): ${repo.description}`).join("; ")}`,
    applications.length > 0 && `Applications: ${applications.slice(0, 30).map((item) => `${item.role} at ${item.company} (${item.status})`).join("; ")}`,
  ].filter(Boolean).join("\n\n");
}

function Copilot() {
  const router = useRouter();
  const parameters = useSearchParams();
  const agentParameter = parameters.get("agent") ?? "";
  const { chats, saveChat, updateMessages, deleteChat } = useStore();
  const [chatId, setChatId] = useState(agentParameter ? "" : chats[0]?.id ?? "");
  const [agentId, setAgentId] = useState(agentParameter);
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [text, setText] = useState("");
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [useSaved, setUseSaved] = useState(true);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [showChats, setShowChats] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const chat = chats.find((item) => item.id === chatId);
  const activeAgent = chat?.agentId ?? agentId;
  const agent = agents.find((item) => item.id === activeAgent);

  useEffect(() => {
    api<{ agents: AgentInfo[] }>("/api/v1/agents?limit=200").then((data) => setAgents(data.agents)).catch(() => {});
    return () => controller.current?.abort();
  }, []);
  const [lastParameter, setLastParameter] = useState(agentParameter);
  if (agentParameter !== lastParameter) {
    setLastParameter(agentParameter);
    if (agentParameter) {
      setAgentId(agentParameter);
      setChatId("");
    }
  }
  const length = chat?.messages.at(-1)?.content.length;
  useEffect(() => {
    // Newer browsers return a promise here, which React would take for a clean-up function.
    void bottom.current?.scrollIntoView({ block: "nearest" });
  }, [length, chatId]);

  const list = useMemo(() => [...chats].filter((item) => item.title.toLowerCase().includes(filter.trim().toLowerCase())).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt)), [chats, filter]);

  async function answer(target: Chat, history: ChatMessage[]) {
    const reply: ChatMessage = { id: newId(), role: "assistant", content: "" };
    updateMessages(target.id, () => [...history, reply]);
    const change = (update: (message: ChatMessage) => ChatMessage) => updateMessages(target.id, (messages) => messages.map((item) => (item.id === reply.id ? update(item) : item)));
    controller.current = new AbortController();
    setStreaming(true);
    setError("");
    try {
      const { meta } = await streamAnswer("/api/copilot", { messages: history.slice(-40).map(({ role, content }) => ({ role, content })), agentId: target.agentId, context: useSaved ? savedContext() : "", settings: aiSettings() }, (piece) => change((message) => ({ ...message, content: message.content + piece })), controller.current.signal);
      change((message) => ({ ...message, model: meta.model }));
      track("agent_chat");
    } catch (err) {
      if (!controller.current?.signal.aborted) setError(err instanceof RequestError ? err.message : "The answer could not be loaded.");
      // An empty bubble helps nobody. A partial answer stays.
      updateMessages(target.id, (messages) => messages.filter((item) => item.id !== reply.id || item.content));
    } finally {
      setStreaming(false);
    }
  }

  function submit(question: string) {
    const content = [question.trim(), file && `Attached file "${file.name}":\n\n${file.text}`].filter(Boolean).join("\n\n");
    if (!content || streaming) return;
    const target: Chat = chat ?? { id: newId(), title: question.trim().slice(0, 60) || file!.name, agentId, messages: [], pinned: false, updatedAt: new Date().toISOString() };
    const history = [...target.messages, { id: newId(), role: "user" as const, content }];
    saveChat({ ...target, messages: history, updatedAt: new Date().toISOString() });
    setChatId(target.id);
    setText("");
    setFile(null);
    void answer(target, history);
  }

  const start = (id = "") => {
    controller.current?.abort();
    setChatId("");
    setAgentId(id);
    setError("");
    setShowChats(false);
    if (agentParameter) router.replace("/copilot");
  };
  const attach = async (selected?: File) => {
    if (!selected) return;
    try {
      const form = new FormData();
      form.append("file", selected);
      const data = await api<{ text: string }>("/api/parse-file", { body: form });
      setFile({ name: selected.name, text: data.text.slice(0, 40_000) });
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const messages = chat?.messages ?? [];
  return (
    <div className="flex h-[calc(100dvh-3.5rem)]">
      <h1 className="sr-only">Agents chat</h1>
      <aside className={cn("w-full shrink-0 flex-col gap-3 border-r p-3 sm:w-72 lg:flex", showChats ? "flex" : "hidden")} aria-label="Chats">
        <div className="flex gap-2"><Button className="flex-1" onClick={() => start()}><MessageSquarePlus aria-hidden /> New chat</Button><Button variant="ghost" size="icon" className="lg:hidden" aria-label="Close chats" onClick={() => setShowChats(false)}><X aria-hidden /></Button></div>
        <div className="relative"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" aria-hidden /><input type="search" aria-label="Search chats" placeholder="Search chats" className={cn(inputClass, "pl-9")} value={filter} onChange={(event) => setFilter(event.target.value)} /></div>
        <ul className="flex-1 space-y-1 overflow-y-auto">
          {list.map((item) => (
            <li key={item.id} className={cn("group flex items-center rounded-lg", item.id === chatId ? "bg-secondary" : "hover:bg-secondary/60")}>
              <button type="button" className="min-w-0 flex-1 px-3 py-2 text-left text-sm" onClick={() => { controller.current?.abort(); setChatId(item.id); setShowChats(false); setError(""); }}><span className="block truncate">{item.title}</span><span className="text-xs text-muted-foreground">{timeAgo(item.updatedAt)}</span></button>
              <button type="button" aria-label={item.pinned ? `Unpin ${item.title}` : `Pin ${item.title}`} aria-pressed={item.pinned} className="flex size-9 items-center justify-center text-muted-foreground hover:text-foreground" onClick={() => saveChat({ ...item, pinned: !item.pinned })}><Pin className={cn("size-4", item.pinned && "fill-current text-primary")} aria-hidden /></button>
              <button type="button" aria-label={`Delete ${item.title}`} className="flex size-9 items-center justify-center text-muted-foreground hover:text-destructive" onClick={() => { if (window.confirm(`Delete "${item.title}"?`)) { deleteChat(item.id); if (item.id === chatId) setChatId(""); } }}><Trash2 className="size-4" aria-hidden /></button>
            </li>
          ))}
          {list.length === 0 && <li className="p-3 text-sm text-muted-foreground">{filter ? "No chat matches." : "Your chats are kept in this browser."}</li>}
        </ul>
      </aside>

      <section className={cn("min-w-0 flex-1 flex-col", showChats ? "hidden lg:flex" : "flex")} aria-label="Conversation">
        <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2 sm:px-6">
          <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setShowChats(true)}>Chats</Button>
          <label className="flex min-w-0 flex-1 items-center gap-2 text-sm"><Bot className="size-4 shrink-0 text-primary" aria-hidden /><span className="sr-only">Agent</span>
            <select className="h-9 min-w-0 max-w-full truncate rounded-md border bg-input px-2" value={activeAgent} onChange={(event) => (chat ? saveChat({ ...chat, agentId: event.target.value }) : setAgentId(event.target.value))}>
              <option value="">Best agent for each question</option>
              {agents.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          {messages.length > 0 && <DownloadMenu name="chat" label="Save" source={{ kind: "markdown", title: chat!.title, content: messages.map((message) => `## ${message.role === "user" ? "You" : agent?.name ?? "Agent"}\n\n${message.content}`).join("\n\n") }} />}
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-6 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-6">
            {messages.length === 0 && (
              <div className="space-y-6 py-8">
                <div><h2 className="text-2xl font-bold">{agent?.name ?? "Ask about your job search"}</h2><p className="mt-1 text-muted-foreground">{agent?.description ?? "Your question goes to the specialist agent that fits it best. You can also pick one above."}</p></div>
                {!agent && <div className="grid gap-2 sm:grid-cols-2">{STARTERS.map((starter) => <button key={starter} type="button" onClick={() => setText(starter)} className="rounded-xl border bg-card p-4 text-left text-sm hover:border-primary/50">{starter}</button>)}</div>}
              </div>
            )}
            {messages.map((message, index) => (
              <article key={message.id} aria-label={message.role === "user" ? "You" : "Agent"} className={message.role === "user" ? "ml-auto w-fit max-w-[85%] rounded-2xl bg-secondary px-4 py-3" : ""}>
                {message.role === "user" ? <p className="max-h-80 overflow-y-auto whitespace-pre-wrap [overflow-wrap:anywhere]">{message.content}</p> : message.content ? <Markdown>{message.content}</Markdown> : <p role="status" className="animate-pulse text-muted-foreground">Thinking…</p>}
                {message.role === "assistant" && message.content && !(streaming && index === messages.length - 1) && (
                  <div className="mt-3 flex flex-wrap items-center gap-2"><CopyButton text={message.content} variant="ghost" />{index === messages.length - 1 && <Button variant="ghost" size="sm" onClick={() => void answer(chat!, messages.slice(0, -1))}><RotateCcw aria-hidden /> Try again</Button>}{message.model && <span className="text-xs text-muted-foreground">{message.model}</span>}</div>
                )}
              </article>
            ))}
            {error && <ErrorNote>{error} {messages.at(-1)?.role === "user" && <button type="button" className="font-medium underline" onClick={() => void answer(chat!, messages)}>Try again</button>}</ErrorNote>}
            <div ref={bottom} />
          </div>
        </div>

        <form className="border-t p-3 sm:px-6 sm:pb-5" onSubmit={(event) => { event.preventDefault(); submit(text); }}>
          <div className="mx-auto max-w-3xl space-y-2">
            {file && <p className="flex w-fit items-center gap-2 rounded-lg border bg-card px-3 py-1.5 text-sm"><Paperclip className="size-4" aria-hidden /> {file.name}<button type="button" aria-label="Remove file" className="p-1" onClick={() => setFile(null)}><X className="size-4" aria-hidden /></button></p>}
            <div className="flex items-end gap-2 rounded-2xl border bg-card p-2 focus-within:border-primary">
              <input ref={fileInput} type="file" className="hidden" accept=".pdf,.docx,.txt,.md" onChange={(event) => { void attach(event.target.files?.[0]); event.target.value = ""; }} />
              <Button type="button" variant="ghost" size="icon" aria-label="Attach a file" onClick={() => fileInput.current?.click()}><Paperclip aria-hidden /></Button>
              <textarea aria-label="Message" rows={1} value={text} onChange={(event) => setText(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) { event.preventDefault(); submit(text); } }} placeholder="Ask a question" className="max-h-48 min-h-10 flex-1 resize-none bg-transparent py-2 outline-none [field-sizing:content]" />
              {streaming ? <Button type="button" size="icon" variant="outline" aria-label="Stop" onClick={() => controller.current?.abort()}><Square aria-hidden /></Button> : <Button size="icon" aria-label="Send" disabled={!text.trim() && !file}><Send aria-hidden /></Button>}
            </div>
            <label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" className="size-4 accent-primary" checked={useSaved} onChange={(event) => setUseSaved(event.target.checked)} /> Let the agent see my saved resume, GitHub check and applications</label>
          </div>
        </form>
      </section>
    </div>
  );
}
