"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { Bot } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { NAV } from "@/lib/nav";

const row = "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm data-[selected=true]:bg-secondary";

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [agents, setAgents] = useState<{ id: string; name: string; description: string }[]>([]);

  useEffect(() => {
    if (query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api<{ agents: typeof agents }>(`/api/v1/agents?limit=8&q=${encodeURIComponent(query)}`, { signal: controller.signal }).then((data) => setAgents(data.agents)).catch(() => {});
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const go = (href: string) => {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  };
  const found = query.trim().length < 2 ? [] : agents;
  const pages = NAV.flatMap((group) => group.items).filter((item) => `${item.name} ${item.description}`.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-24 max-w-lg translate-y-0 gap-0 p-0">
        <DialogTitle className="sr-only">Search pages and agents</DialogTitle>
        <Command shouldFilter={false} loop>
          <Command.Input value={query} onValueChange={setQuery} placeholder="Search pages and agents" className="h-12 w-full border-b bg-transparent px-4 pr-12 text-base outline-none placeholder:text-muted-foreground" />
          <Command.List className="max-h-[60vh] overflow-y-auto p-2">
            <Command.Empty className="p-4 text-center text-sm text-muted-foreground">Nothing found.</Command.Empty>
            {pages.length > 0 && (
              <Command.Group heading="Pages" className="text-xs text-muted-foreground">
                {pages.map(({ href, name, description, icon: Icon }) => (
                  <Command.Item key={href} value={href} onSelect={() => go(href)} className={row}>
                    <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0"><span className="block text-foreground">{name}</span><span className="block truncate text-xs text-muted-foreground">{description}</span></span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
            {found.length > 0 && (
              <Command.Group heading="Agents" className="mt-2 text-xs text-muted-foreground">
                {found.map((agent) => (
                  <Command.Item key={agent.id} value={agent.id} onSelect={() => go(`/copilot?agent=${agent.id}`)} className={row}>
                    <Bot className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0"><span className="block text-foreground">{agent.name}</span><span className="block truncate text-xs text-muted-foreground">{agent.description}</span></span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
