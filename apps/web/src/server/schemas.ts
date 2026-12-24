import { z } from "zod";

const line = z.string().max(500).default("");
const lines = z.array(z.string().max(2000)).max(100).default([]);

export const resumeSchema = z.object({
  header: z.object({ name: line, email: line, phone: line, linkedin: line, github: line, website: line, location: line }).prefault({}),
  summary: z.string().max(5000).default(""),
  experience: z.array(z.object({ role: line, company: line, location: line, duration: line, bullets: lines })).max(50).default([]),
  projects: z.array(z.object({ name: line, tech_stack: line, bullets: lines })).max(50).default([]),
  skills: z.array(z.string().max(200)).max(200).default([]),
  education: z.array(z.object({ degree: line, institution: line, location: line, duration: line, gpa: line })).max(20).default([]),
  certifications: lines,
  achievements: lines,
});
