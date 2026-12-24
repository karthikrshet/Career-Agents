import { z } from "zod";
import { db } from "@/server/db";
import { hashPassword, passwordProblem, verifyPassword } from "@/server/passwords";
import { ApiError, route } from "@/server/route";

/** Changes the password and signs out every device, this one included. */
export const PUT = route({ auth: "session", limit: ["password", 5], body: z.object({ current: z.string().max(200).default(""), password: z.string().max(200) }) }, async ({ user, body }) => {
  const existing = await db().passwordCredential.findUnique({ where: { userId: user.id } });
  if (existing && !(await verifyPassword(body.current, existing.hash))) throw new ApiError(400, "The current password is not right.", "WRONG_PASSWORD");
  const problem = passwordProblem(body.password, user.email);
  if (problem) throw new ApiError(400, problem, "WEAK_PASSWORD");
  const hash = await hashPassword(body.password);
  await db().$transaction([
    db().passwordCredential.upsert({ where: { userId: user.id }, create: { userId: user.id, hash }, update: { hash } }),
    db().user.update({ where: { id: user.id }, data: { sessionVersion: { increment: 1 } } }),
  ]);
  return { ok: true };
});
