import { z } from "zod";
import { accountsEnabled, emailConfig, siteUrl } from "@/server/config";
import { db } from "@/server/db";
import { hashPassword, hashToken, newToken, passwordProblem } from "@/server/passwords";
import { ApiError, route } from "@/server/route";
import { safeLogger } from "../../../../../../../packages/security";

const HOUR = 60 * 60_000;

/** Step 1: send a link. The answer is the same whether or not the account exists. */
export const POST = route({ limit: ["reset", 3], body: z.object({ email: z.email("Enter a valid email address.") }) }, async ({ body }) => {
  const mail = emailConfig();
  if (!accountsEnabled() || !mail) throw new ApiError(503, "This site cannot send email yet, so passwords cannot be reset here.", "EMAIL_OFF");
  const email = body.email.toLowerCase();
  const user = await db().user.findUnique({ where: { email }, select: { id: true } });
  if (user) {
    const token = newToken();
    const identifier = `reset:${user.id}`;
    await db().$transaction([
      db().verificationToken.deleteMany({ where: { identifier } }),
      db().verificationToken.create({ data: { identifier, token: hashToken(token), expires: new Date(Date.now() + HOUR) } }),
    ]);
    const link = `${siteUrl()}/login?reset=${token}`;
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${mail.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: mail.from, to: email, subject: "Reset your Career Agents password", text: `Open this link within one hour to set a new password:\n\n${link}\n\nIf you did not ask for this, you can ignore this email.` }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      safeLogger.error("Password reset email failed", await response.text());
      throw new ApiError(502, "The email could not be sent. Try again later.", "EMAIL_FAILED");
    }
  }
  return { ok: true };
});

/** Step 2: use the link. */
export const PUT = route({ limit: ["reset", 5], body: z.object({ token: z.string().length(43), password: z.string().max(200) }) }, async ({ body: { token, password } }) => {
  if (!accountsEnabled()) throw new ApiError(503, "Accounts are not set up on this site.", "ACCOUNTS_OFF");
  const problem = passwordProblem(password);
  if (problem) throw new ApiError(400, problem, "WEAK_PASSWORD");
  const found = await db().verificationToken.findUnique({ where: { token: hashToken(token) } });
  if (!found || found.expires < new Date() || !found.identifier.startsWith("reset:")) throw new ApiError(400, "This link has expired. Ask for a new one.", "BAD_TOKEN");
  const userId = found.identifier.slice(6);
  const hash = await hashPassword(password);
  await db().$transaction([
    db().verificationToken.deleteMany({ where: { identifier: found.identifier } }),
    db().passwordCredential.upsert({ where: { userId }, create: { userId, hash }, update: { hash } }),
    db().user.update({ where: { id: userId }, data: { emailVerified: new Date(), sessionVersion: { increment: 1 } } }),
    db().apiToken.deleteMany({ where: { userId } }),
  ]);
  return { ok: true };
});
