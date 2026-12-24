import type { Metadata } from "next";
import { InterviewRunner } from "@/components/interview/runner";
import { Page } from "@/components/app/page";

export const metadata: Metadata = { title: "Mock interview" };

export default function InterviewPage() {
  return <Page title="Mock interview" description="Answer a few questions in writing and get feedback on each answer."><InterviewRunner /></Page>;
}
