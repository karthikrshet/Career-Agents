import "server-only";
import companies from "../../../../companies.json";

interface Company {
  id: string;
  name: string;
  skills: string[];
}

export const companySkills = (name: string) => (companies.companies as Company[]).find((item) => [item.id, item.name.toLowerCase()].includes(name.toLowerCase().trim()))?.skills ?? [];

export const MODES = ["behavioral", "technical", "system_design", "hr"] as const;

const BANK: Record<(typeof MODES)[number], string[]> = {
  behavioral: [
    "Tell me about a technical disagreement with a teammate. How was it settled?", "Describe something you shipped that went wrong. What did you change afterwards?", "Tell me about a problem you fixed that was not your job.",
    "Tell me about a project where the requirements were unclear.", "What is the most useful thing you built, and how do you know it helped?", "Tell me about a time you had to say no to a request.", "Describe a time you had to learn something quickly to finish your work.",
    "Tell me about feedback that was hard to hear. What did you do with it?", "Describe a deadline you missed or nearly missed.", "Tell me about someone you helped to get better at their job.",
  ],
  technical: [
    "Walk me through a hard bug you found. How did you narrow it down?", "How would you find out why an endpoint became slow after a release?", "When would you choose a relational database over a document database?", "How do you decide what to test, and at which level?",
    "How would you make a write operation safe to retry?", "What happens between typing an address in the browser and seeing the page?", "How would you change a database column that a running service uses, without downtime?", "Explain a race condition you have seen or can imagine, and how to prevent it.",
    "How do you keep secrets out of code and logs?", "How would you add caching to a service, and what could go wrong?",
  ],
  system_design: [
    "Design a service that shortens links. Start with the requirements you would ask about.", "Design notifications that reach a person once, by push, email or SMS.", "Design a rate limiter for a public API that runs on many servers.", "Design file uploads for files up to 5 GB.",
    "Design a job queue where no job is lost and none runs twice at the same time.", "Design search for a shop with ten million products.", "Design a chat with groups of up to 500 people.", "Design a dashboard that shows sales within a few seconds.",
  ],
  hr: ["Tell me about yourself in two minutes.", "Why are you leaving your current role?", "Why this company?", "What are your salary expectations?", "What kind of manager do you work well with?", "What would make you turn down our offer?", "Where do you want to be in three years?", "When could you start, and what is your notice period?"],
};

/** Questions without AI: skills the job names first, then the general bank. */
export function bankQuestions(mode: (typeof MODES)[number], skills: string[], count: number): string[] {
  const bank = [...BANK[mode]];
  for (let i = bank.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bank[i], bank[j]] = [bank[j], bank[i]];
  }
  const specific = mode === "technical" ? skills.slice(0, Math.ceil(count / 2)).map((skill) => `Tell me about a real problem you solved with ${skill}. What did you try first?`) : [];
  return [...specific, ...bank].slice(0, count);
}
