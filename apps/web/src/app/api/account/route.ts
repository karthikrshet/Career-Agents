import { z } from "zod";
import { db } from "@/server/db";
import { ApiError, route } from "@/server/route";

const optional = (max: number) => z.string().trim().max(max).nullish();
const profile = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  targetRole: optional(120),
  targetCompany: optional(120),
  githubUsername: z.string().regex(/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i, "Not a GitHub username.").nullish().or(z.literal("").transform(() => null)),
  linkedinUrl: z.url().max(300).refine((value) => /^https:\/\/([\w-]+\.)?linkedin\.com\//.test(value), "Not a LinkedIn link.").nullish().or(z.literal("").transform(() => null)),
});
const select = { id: true, name: true, email: true, image: true, targetRole: true, targetCompany: true, githubUsername: true, linkedinUrl: true, createdAt: true } as const;

export const GET = route({ auth: "token" }, ({ user }) => db().user.findUnique({ where: { id: user.id }, select }));

export const PATCH = route({ auth: "session", body: profile }, ({ user, body }) => db().user.update({ where: { id: user.id }, data: body, select }));

/** Deletes the account and everything stored with it. */
export const DELETE = route({ auth: "session", limit: ["account-delete", 3], body: z.object({ email: z.string() }) }, async ({ user, body }) => {
  if (body.email.toLowerCase().trim() !== user.email) throw new ApiError(400, "Type your account's email address to confirm.", "NOT_CONFIRMED");
  await db().$transaction([
    db().analyticsEvent.deleteMany({ where: { userId: user.id } }),
    db().verificationToken.deleteMany({ where: { identifier: { contains: user.id } } }),
    db().user.delete({ where: { id: user.id } }),
  ]);
  return { ok: true };
});
