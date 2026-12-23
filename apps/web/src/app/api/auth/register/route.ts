import { z } from "zod";
import { accountsEnabled } from "@/server/config";
import { db } from "@/server/db";
import { hashPassword, passwordProblem } from "@/server/passwords";
import { ApiError, route } from "@/server/route";

const body = z.object({ name: z.string().trim().min(1, "Enter your name.").max(100), email: z.email("Enter a valid email address.").max(254), password: z.string().max(200) });

export const POST = route({ limit: ["register", 5], body }, async ({ body: { name, email: rawEmail, password } }) => {
  if (!accountsEnabled()) throw new ApiError(503, "Accounts are not set up on this site.", "ACCOUNTS_OFF");
  const email = rawEmail.toLowerCase();
  const problem = passwordProblem(password, email);
  if (problem) throw new ApiError(400, problem, "WEAK_PASSWORD");
  const hash = await hashPassword(password);
  if (await db().user.findUnique({ where: { email }, select: { id: true } })) throw new ApiError(409, "There is already an account with this email. Sign in instead.", "EMAIL_TAKEN");
  await db().user.create({ data: { name, email, password: { create: { hash } }, settings: { create: {} }, metrics: { create: {} } } });
  return { ok: true };
});
