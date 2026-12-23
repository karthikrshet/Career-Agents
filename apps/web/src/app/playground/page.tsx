import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/app/page";
import { Playground } from "./playground";

export const metadata: Metadata = { title: "Coding practice", description: "Original interview problems with tests that really run, in JavaScript, TypeScript and Python." };

export default function PlaygroundPage() {
  return <Page wide title="Coding practice" description="Your code runs in your browser, against real tests."><Suspense><Playground /></Suspense></Page>;
}
