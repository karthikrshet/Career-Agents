"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useReady } from "@/hooks/use-ready";
import { APP_ROUTES } from "@/lib/nav";
import { useStore } from "@/lib/store";
import { Workspace } from "./workspace";
import { Site } from "./site";

function useTheme() {
  const ready = useReady();
  const theme = useStore((state) => state.theme);
  useEffect(() => {
    if (!ready) return;
    const system = matchMedia("(prefers-color-scheme: light)");
    const apply = () => document.documentElement.classList.toggle("light", theme === "light" || (theme === "system" && system.matches));
    apply();
    system.addEventListener("change", apply);
    return () => system.removeEventListener("change", apply);
  }, [ready, theme]);
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  useTheme();
  if (pathname === "/login") return <main id="content">{children}</main>;
  return APP_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`)) ? <Workspace>{children}</Workspace> : <Site>{children}</Site>;
}
