import { BarChart3, Bot, Briefcase, Building2, Code, FileText, GitBranch, Kanban, LayoutDashboard, Link2, Mic, Settings, Sparkles, Terminal, Volume2, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  name: string;
  description: string;
  icon: LucideIcon;
}

export const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: "Work",
    items: [
      { href: "/dashboard", name: "Dashboard", description: "Your scores, applications and next steps", icon: LayoutDashboard },
      { href: "/copilot", name: "Agents chat", description: "Ask one of the specialist agents", icon: Bot },
      { href: "/marketplace", name: "All agents", description: "Browse, copy and download agent prompts", icon: Sparkles },
    ],
  },
  {
    title: "Apply",
    items: [
      { href: "/resume", name: "Resume", description: "Score, fix and export your resume", icon: FileText },
      { href: "/jobs", name: "Find jobs", description: "Live openings, ranked by your resume", icon: Briefcase },
      { href: "/tracker", name: "Applications", description: "Track every application", icon: Kanban },
      { href: "/linkedin", name: "LinkedIn", description: "Check your profile and write posts and messages", icon: Link2 },
      { href: "/github", name: "GitHub", description: "Check your public profile and repositories", icon: GitBranch },
    ],
  },
  {
    title: "Prepare",
    items: [
      { href: "/interview", name: "Mock interview", description: "Answer in writing and get feedback", icon: Mic },
      { href: "/interview/voice", name: "Voice interview", description: "Answer out loud", icon: Volume2 },
      { href: "/prephub", name: "Company guides", description: "Interview stages and preparation steps", icon: Building2 },
      { href: "/playground", name: "Coding practice", description: "Problems with real tests", icon: Code },
      { href: "/reports", name: "Report", description: "Everything in one document", icon: BarChart3 },
    ],
  },
  {
    title: "Set up",
    items: [
      { href: "/mcp", name: "MCP server", description: "Use the tools in Claude, Cursor and others", icon: Terminal },
      { href: "/settings", name: "Settings", description: "AI provider, account and data", icon: Settings },
    ],
  },
];

export const APP_ROUTES = NAV.flatMap((group) => group.items.map((item) => item.href));
export const REPO = "https://github.com/karthikrshet/Career-Agents";
export const EXTERNAL = { target: "_blank", rel: "noopener noreferrer" } as const;
