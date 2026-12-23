import { z } from "zod";
import { db } from "@/server/db";
import { ApiError, preflight, route } from "@/server/route";
import { applicationFields, toClient } from "./schema";

const create = applicationFields.partial().required({ company: true, role: true }).extend({ id: z.string().regex(/^[\w-]{8,64}$/).optional() });

export const OPTIONS = preflight;

export const GET = route({ auth: "token" }, async ({ user }) =>
  (await db().jobApplication.findMany({ where: { userId: user.id }, orderBy: { updatedAt: "desc" }, take: 1000 })).map(toClient));

/** Adds an application. Sending the same posting twice returns the one already saved. */
export const POST = route({ auth: "token", body: create }, async ({ user, body: { id, ...fields } }) => {
  if (id || fields.url) {
    const existing = await db().jobApplication.findFirst({ where: { userId: user.id, OR: [...(id ? [{ id }] : []), ...(fields.url ? [{ url: fields.url }] : [])] } });
    if (existing) return { ...toClient(existing), existing: true };
  }
  if ((await db().jobApplication.count({ where: { userId: user.id } })) >= 1000) throw new ApiError(400, "You have reached 1,000 applications.", "TOO_MANY");
  // An id that belongs to someone else must not reveal that it exists, so a new one is made.
  const taken = id ? await db().jobApplication.findUnique({ where: { id }, select: { id: true } }) : null;
  return toClient(await db().jobApplication.create({ data: { ...(id && !taken ? { id } : {}), status: "Applied", ...fields, userId: user.id } }));
});
