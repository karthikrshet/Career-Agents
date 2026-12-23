"use client";

import type { ReactNode } from "react";
import { AlertTriangle, Loader2, type LucideIcon } from "lucide-react";
import { useReady } from "@/hooks/use-ready";
import { cn } from "@/lib/utils";

/** Frame of every workspace page: heading, actions and content. */
export function Page({ title, description, actions, children, wide = false }: { title: string; description?: string; actions?: ReactNode; children: ReactNode; wide?: boolean }) {
  const ready = useReady();
  return (
    <div className={cn("mx-auto w-full space-y-6 px-4 py-6 sm:px-6 lg:py-8", wide ? "max-w-[1500px]" : "max-w-6xl")}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-muted-foreground">{description}</p>}
        </div>
        {ready && actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      {ready ? children : <Skeleton />}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2" role="status" aria-label="Loading">
      {[0, 1, 2, 3].map((index) => <div key={index} className="h-36 animate-pulse rounded-xl border bg-card" />)}
    </div>
  );
}

export function Panel({ title, description, actions, children, className }: { title?: string; description?: string; actions?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-xl border bg-card p-4 sm:p-5", className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="font-semibold">{title}</h2>}
            {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

const tone = (score: number) => (score >= 75 ? "text-success" : score >= 50 ? "text-warning" : "text-destructive");
const fill = (score: number) => (score >= 75 ? "bg-success" : score >= 50 ? "bg-warning" : "bg-destructive");

export function Score({ value, label, size = "md" }: { value: number; label?: string; size?: "sm" | "md" }) {
  return (
    <p className="leading-none">
      <span className={cn("font-bold tabular-nums", tone(value), size === "md" ? "text-5xl" : "text-2xl")}>{value}</span>
      <span className="ml-1 text-sm text-muted-foreground">of 100{label ? ` ${label}` : ""}</span>
    </p>
  );
}

export function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span className="capitalize">{label}</span>
        <span className="tabular-nums text-muted-foreground">{value}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-secondary" role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
        <div className={cn("h-full rounded-full", fill(value))} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export function Empty({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-12 text-center">
      <Icon className="size-8 text-muted-foreground" aria-hidden />
      <p className="font-medium">{title}</p>
      {children && <div className="max-w-md text-sm text-muted-foreground">{children}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorNote({ children, className }: { children: ReactNode; className?: string }) {
  if (!children) return null;
  return (
    <div role="alert" className={cn("flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm", className)}>
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
      <div className="min-w-0 [overflow-wrap:anywhere]">{children}</div>
    </div>
  );
}

export function Busy({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" aria-hidden /> {children}
    </p>
  );
}

export function Tag({ children, tone: color = "plain" }: { children: ReactNode; tone?: "plain" | "good" | "bad" | "warn" | "info" }) {
  const colors = { plain: "border-border bg-secondary", good: "border-success/40 bg-success/10 text-success", bad: "border-destructive/40 bg-destructive/10 text-destructive", warn: "border-warning/40 bg-warning/10 text-warning", info: "border-primary/40 bg-primary/10 text-primary" };
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium", colors[color])}>{children}</span>;
}

export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

const control = "w-full rounded-lg border bg-input px-3 text-base sm:text-sm placeholder:text-muted-foreground/70 disabled:opacity-50";
export const inputClass = cn(control, "h-10");
export const textareaClass = cn(control, "py-2 leading-relaxed");

/** A row of buttons that switches between views of the same page. */
export function Tabs<T extends string>({ value, onChange, options, label }: { value: T; onChange: (value: T) => void; options: { id: T; name: string }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto rounded-lg border bg-card p-1">
      {options.map((option) => (
        <button key={option.id} role="tab" type="button" aria-selected={option.id === value} onClick={() => onChange(option.id)} className={cn("h-9 whitespace-nowrap rounded-md px-3 text-sm font-medium", option.id === value ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground")}>
          {option.name}
        </button>
      ))}
    </div>
  );
}
