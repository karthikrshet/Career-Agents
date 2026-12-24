import type { ReactNode } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { EXTERNAL, REPO } from "@/lib/nav";

const LINKS = [["/marketplace", "Agents"], ["/docs", "Docs"], ["/about", "About"]] as const;

/** Header and footer of the public pages. */
export function Site({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Logo />
          <nav aria-label="Site" className="ml-auto hidden gap-6 text-sm text-muted-foreground sm:flex">
            {LINKS.map(([href, name]) => <Link key={href} href={href} className="hover:text-foreground">{name}</Link>)}
            <a href={REPO} {...EXTERNAL} className="hover:text-foreground">GitHub</a>
          </nav>
          <Button asChild size="sm" className="ml-auto sm:ml-0"><Link href="/dashboard">Open the app</Link></Button>
        </div>
      </header>
      <main id="content" className="flex-1">{children}</main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-8 text-sm text-muted-foreground sm:px-6">
          <p className="mr-auto">Free and open source under the MIT license.</p>
          {[...LINKS, ["/privacy", "Privacy"] as const, ["/terms", "Terms"] as const].map(([href, name]) => <Link key={href} href={href} className="hover:text-foreground">{name}</Link>)}
          <a href={`${REPO}/issues`} {...EXTERNAL} className="hover:text-foreground">Report a problem</a>
        </div>
      </footer>
    </div>
  );
}

export function Article({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
      {intro && <p className="mt-3 text-lg text-muted-foreground">{intro}</p>}
      <div className="prose-app mt-8">{children}</div>
    </article>
  );
}
