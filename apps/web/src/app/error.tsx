"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto flex max-w-md flex-col items-start gap-4 px-4 py-20">
      <h1 className="text-2xl font-bold">This page stopped working</h1>
      <p className="text-muted-foreground">Your saved data is still in this browser. Try again, or go back to the dashboard.{error.digest && ` If you report it, include the code ${error.digest}.`}</p>
      <div className="flex gap-2"><Button onClick={reset}>Try again</Button><Button asChild variant="outline"><Link href="/dashboard">Dashboard</Link></Button></div>
    </div>
  );
}
