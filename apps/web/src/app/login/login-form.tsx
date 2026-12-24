"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Busy, ErrorNote, Field, inputClass } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { useAccount } from "@/hooks/use-account";
import { useRequest } from "@/hooks/use-request";
import { api, RequestError } from "@/lib/api";
import { safePath } from "@/lib/utils";

const MESSAGES: Record<string, string> = {
  CredentialsSignin: "The email address or password is not right.",
  TooManyAttempts: "Too many attempts. Wait a few minutes and try again.",
  EmailNotVerified: "That account has no confirmed email address. Confirm it with the provider, then try again.",
  AccessDenied: "The provider did not let you in.",
};

export function LoginForm() {
  const router = useRouter();
  const parameters = useSearchParams();
  const next = safePath(parameters.get("next"));
  const token = parameters.get("reset") ?? "";
  const code = parameters.get("error");
  const { loaded, config, user, load } = useAccount();
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [values, setValues] = useState({ name: "", email: "", password: "" });
  const [notice, setNotice] = useState("");
  const { busy, error, run } = useRequest();
  useEffect(() => { if (!loaded) void load(); }, [loaded, load]);
  useEffect(() => { if (user && !token) router.replace(next); }, [user, token, next, router]);
  const input = (name: keyof typeof values, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => <Field label={label}><input className={inputClass} required value={values[name]} onChange={(event) => setValues({ ...values, [name]: event.target.value })} {...props} /></Field>;

  const enter = async () => {
    const result = await signIn("credentials", { email: values.email, password: values.password, redirect: false });
    if (result?.error || !result?.ok) throw new RequestError(MESSAGES[result?.error ?? ""] ?? MESSAGES.CredentialsSignin);
    await load();
    router.replace(next);
  };
  const submit = () =>
    run("One moment", async () => {
      setNotice("");
      if (token) {
        await api("/api/auth/reset", { method: "PUT", body: { token, password: values.password } });
        setNotice("Your password is changed. Sign in with it.");
        router.replace("/login");
      } else if (mode === "forgot") {
        await api("/api/auth/reset", { body: { email: values.email } });
        setNotice("If there is an account with this address, a link is on its way.");
      } else {
        if (mode === "up") await api("/api/auth/register", { body: values });
        await enter();
      }
    });

  const title = token ? "Choose a new password" : mode === "up" ? "Create an account" : mode === "forgot" ? "Reset your password" : "Sign in";
  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4 py-10">
      <Logo />
      <div><h1 className="text-2xl font-bold">{title}</h1>{!token && mode !== "forgot" && <p className="mt-1 text-sm text-muted-foreground">An account keeps your applications on all your devices. Everything else works without one.</p>}</div>
      {!loaded ? <Busy>Loading…</Busy> : !config.accounts ? <p className="text-sm">Accounts are not set up on this site. You can use every tool without one.</p> : (
        <>
          {code && !error && <ErrorNote>{MESSAGES[code] ?? "Sign-in did not work. Try again."}</ErrorNote>}
          {notice && <p role="status" className="rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-sm">{notice}</p>}
          <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
            {mode === "up" && !token && input("name", "Name", { autoComplete: "name", maxLength: 100 })}
            {!token && input("email", "Email", { type: "email", autoComplete: "email" })}
            {(token || mode !== "forgot") && input("password", token ? "New password" : "Password", { type: "password", autoComplete: token || mode === "up" ? "new-password" : "current-password", ...(token || mode === "up" ? { minLength: 10, placeholder: "At least 10 characters" } : {}) })}
            <Button className="w-full" disabled={Boolean(busy)}>{token ? "Save password" : mode === "up" ? "Create account" : mode === "forgot" ? "Send me a link" : "Sign in"}</Button>
            <ErrorNote>{error}</ErrorNote>
          </form>
          {!token && mode !== "forgot" && config.providers.length > 0 && <div className="space-y-2 border-t pt-5">{config.providers.map((provider) => <Button key={provider.id} variant="outline" className="w-full" onClick={() => void signIn(provider.id, { callbackUrl: next })}>Continue with {provider.name}</Button>)}</div>}
          {!token && <div className="flex flex-wrap justify-between gap-2 text-sm"><button type="button" className="py-1 text-primary underline" onClick={() => setMode(mode === "in" ? "up" : "in")}>{mode === "in" ? "Create an account" : "Sign in instead"}</button>{mode === "in" && config.passwordReset && <button type="button" className="py-1 text-primary underline" onClick={() => setMode("forgot")}>Forgot your password?</button>}</div>}
        </>
      )}
      <Link href={next} className="text-sm text-muted-foreground underline">Continue without an account</Link>
    </div>
  );
}
