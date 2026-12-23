"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV } from "@/lib/nav";
import { cn } from "@/lib/utils";

export function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  // "/interview/voice" also starts with "/interview", so the longest match wins.
  const active = NAV.flatMap((group) => group.items).filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`)).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav aria-label="Workspace" className="space-y-5">
      {NAV.map((group) => (
        <div key={group.title}>
          <p className="mb-1 px-3 text-xs font-medium text-muted-foreground">{group.title}</p>
          <ul>
            {group.items.map(({ href, name, icon: Icon }) => (
              <li key={href}>
                <Link href={href} onClick={onNavigate} aria-current={href === active ? "page" : undefined} className={cn("flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm", href === active ? "bg-primary/15 font-medium text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground")}>
                  <Icon className="size-4 shrink-0" aria-hidden /> {name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
