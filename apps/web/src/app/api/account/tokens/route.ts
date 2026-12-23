import { z } from "zod";
import { db } from "@/server/db";
import { hashToken, newToken } from "@/server/passwords";
import { ApiError, route } from "@/server/route";

const select = { id: true, name: true, createdAt: true, lastUsedAt: true, expiresAt: true } as const;

export const GET = route({ auth: "session" }, ({ user }) => db().apiToken.findMany({ where: { userId: user.id }, select, orderBy: { createdAt: "desc" } }));

/** The token is shown once. Only its hash is stored. */
export const POST = route({ auth: "session", limit: ["tokens", 10], body: z.object({ name: z.string().trim().min(1).max(60).default("Browser extension"), days: z.number().int().min(1).max(365).default(90) }) }, async ({ user, body }) => {
  if ((await db().apiToken.count({ where: { userId: user.id } })) >= 10) throw new ApiError(400, "You have 10 tokens. Delete one first.", "TOO_MANY");
  const token = newToken("ca_");
  const created = await db().apiToken.create({ data: { userId: user.id, name: body.name, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + body.days * 86_400_000) }, select });
  return { ...created, token };
});
