"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { LogIn, Menu, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { CommandPalette } from "./command-palette";
import { NavList } from "./nav-list";
import { useAccount, useAccountSync } from "@/hooks/use-account";
import { useReady } from "@/hooks/use-ready";

export function Workspace({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  const [palette, setPalette] = useState(false);
  const pathname = usePathname();
  const ready = useReady();
  const { user, config } = useAccount();
  useAccountSync(ready);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPalette((open) => !open);
      }
    };
    const onFull = () => toast.error("This browser has no space left to save your work. Export a backup in Settings.", { id: "storage" });
    window.addEventListener("keydown", onKey);
    window.addEventListener("career-agents:storage-full", onFull);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("career-agents:storage-full", onFull);
    };
  }, []);

  return (
    <div className="flex min-h-dvh">
      <a href="#content" className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 overflow-y-auto border-r p-3 md:flex">
        <Logo className="p-2" />
        <NavList />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur sm:px-6">
          <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu" onClick={() => setMenu(true)}><Menu aria-hidden /></Button>
          <Logo className="md:hidden" />
          <button type="button" onClick={() => setPalette(true)} className="ml-auto flex h-9 items-center gap-2 rounded-lg border px-3 text-sm text-muted-foreground hover:text-foreground md:ml-0" aria-label="Search pages and agents">
            <Search className="size-4" aria-hidden /> <span className="hidden sm:inline">Search</span> <kbd className="hidden rounded border bg-muted px-1.5 text-xs lg:inline">Ctrl K</kbd>
          </button>
          <div className="md:ml-auto">
            {user ? (
              <Link href="/settings#account" className="flex size-9 items-center justify-center rounded-full border bg-secondary text-sm font-semibold" aria-label={`Account: ${user.name}`}>{user.name.slice(0, 1).toUpperCase()}</Link>
            ) : config.accounts ? (
              <Button asChild variant="outline" size="sm"><Link href={`/login?next=${encodeURIComponent(pathname)}`}><LogIn aria-hidden /> Sign in</Link></Button>
            ) : null}
          </div>
        </header>
        <main id="content" className="flex-1">{children}</main>
      </div>

      <Dialog open={menu} onOpenChange={setMenu}>
        <DialogContent className="left-0 top-0 h-dvh max-w-72 translate-x-0 translate-y-0 content-start gap-6 overflow-y-auto rounded-none border-y-0 border-l-0 p-3">
          <DialogTitle className="sr-only">Menu</DialogTitle>
          <Logo className="p-2" />
          <NavList onNavigate={() => setMenu(false)} />
        </DialogContent>
      </Dialog>
      <CommandPalette open={palette} onOpenChange={setPalette} />
    </div>
  );
}

