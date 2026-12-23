import { z } from "zod";

export const STATUSES = ["Wishlist", "Applied", "OA", "Phone Screen", "Onsite", "Offer", "Rejected", "Withdrawn"] as const;

const line = (max: number) => z.string().trim().max(max);
const webLink = z.union([z.literal(""), z.url({ protocol: /^https?$/, message: "Not a web link." }).max(2000)]);

export const applicationFields = z.object({
  company: line(200).min(1, "Enter a company."),
  role: line(200).min(1, "Enter a job title."),
  status: z.enum(STATUSES),
  location: line(200),
  salary: line(100),
  referral: line(200),
  recruiter: line(200),
  notes: z.string().max(10_000),
  url: webLink,
  tags: z.array(line(40)).max(20),
  appliedDate: z.coerce.date(),
});

export const toClient = <T extends { userId: string; updatedAt: Date }>({ userId, updatedAt, ...item }: T) => ({ ...item, lastUpdated: updatedAt });
