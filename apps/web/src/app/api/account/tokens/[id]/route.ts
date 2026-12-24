import { db } from "@/server/db";
import { ApiError, route } from "@/server/route";

export const DELETE = route({ auth: "session" }, async ({ user, params }) => {
  const { count } = await db().apiToken.deleteMany({ where: { id: params.id, userId: user.id } });
  if (count === 0) throw new ApiError(404, "There is no such token.", "NOT_FOUND");
  return { ok: true };
});
