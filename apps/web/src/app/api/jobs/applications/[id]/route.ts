import { db } from "@/server/db";
import { ApiError, preflight, route } from "@/server/route";
import { applicationFields, toClient } from "../schema";

const missing = () => new ApiError(404, "There is no such application.", "NOT_FOUND");

export const OPTIONS = preflight;

export const PATCH = route({ auth: "token", body: applicationFields.partial() }, async ({ user, params, body }) => {
  // The owner is part of the filter, so another person's id changes nothing.
  const { count } = await db().jobApplication.updateMany({ where: { id: params.id, userId: user.id }, data: body });
  if (count === 0) throw missing();
  return toClient(await db().jobApplication.findUniqueOrThrow({ where: { id: params.id } }));
});

export const DELETE = route({ auth: "token" }, async ({ user, params }) => {
  const { count } = await db().jobApplication.deleteMany({ where: { id: params.id, userId: user.id } });
  if (count === 0) throw missing();
  return { ok: true };
});
