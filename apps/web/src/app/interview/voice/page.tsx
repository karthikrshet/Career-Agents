import type { Metadata } from "next";
import { InterviewRunner } from "@/components/interview/runner";
import { Page } from "@/components/app/page";

export const metadata: Metadata = { title: "Voice interview" };

export default function VoiceInterviewPage() {
  return <Page title="Voice interview" description="Questions are read out and you answer by speaking. Your browser turns speech into text, and may use its maker's online service to do it."><InterviewRunner voice /></Page>;
}
