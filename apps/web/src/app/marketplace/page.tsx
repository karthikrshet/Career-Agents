import type { Metadata } from "next";
import { agents, divisions } from "@/server/catalog";
import { AgentBrowser } from "./agent-browser";

export const metadata: Metadata = { title: "All agents", description: `${agents.length} specialist career agents. Chat with one, copy its prompt, or add it to Claude Code, Cursor and other tools.` };

export default function MarketplacePage() {
  return <AgentBrowser agents={agents.map(({ id, name, division, description, skills }) => ({ id, name, division, description, skills: skills.slice(0, 4) }))} divisions={divisions.map(({ division, name, count }) => ({ id: division, name, count }))} />;
}
