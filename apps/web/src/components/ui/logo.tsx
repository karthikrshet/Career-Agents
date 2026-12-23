import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className, tagline }: { className?: string; tagline?: string }) {
  return (
    <Link href="/" className={cn("inline-flex items-center gap-2.5 rounded-lg", className)}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 p-1">
        <Image src="/branding/logo.svg" alt="" width={24} height={24} unoptimized priority />
      </span>
      <span>
        <span className="block font-bold leading-tight tracking-tight">Career Agents</span>
        {tagline && <span className="block text-xs text-muted-foreground">{tagline}</span>}
      </span>
    </Link>
  );
}
