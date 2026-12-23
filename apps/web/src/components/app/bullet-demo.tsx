"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { textareaClass } from "@/components/app/page";
import type { BulletReview } from "@/lib/types";
import { reviewBullet } from "../../../../../packages/resume/analyze.js";

/** The real bullet check from the resume page. It runs in the browser. */
export function BulletDemo() {
  const [text, setText] = useState("Responsible for managing the checkout service");
  const review = reviewBullet(text) as BulletReview & { needsWork: boolean };
  return (
    <div className="rounded-2xl border bg-card p-5 sm:p-6">
      <label className="block"><span className="font-semibold">Try it: paste one line from your resume</span><textarea className={`${textareaClass} mt-3`} rows={3} maxLength={400} value={text} onChange={(event) => setText(event.target.value)} /></label>
      <div className="mt-5 min-h-44" aria-live="polite">
        {!text.trim() ? <p className="text-sm text-muted-foreground">What did you do, and what changed because of it?</p> : review.needsWork ? (
          <>
            <ul className="space-y-1.5 text-sm">{review.issues.map((issue) => <li key={issue.type} className="flex gap-2"><span aria-hidden className="text-warning">•</span>{issue.message}</li>)}</ul>
            <p className="mb-1 mt-5 text-sm text-muted-foreground">Try</p>
            <p className="text-lg leading-snug">{review.suggestion}</p>
          </>
        ) : <p className="flex items-start gap-2"><Check className="mt-0.5 size-5 shrink-0 text-success" aria-hidden /> This line starts with an action and shows a result. Check the rest of your resume next.</p>}
      </div>
    </div>
  );
}
