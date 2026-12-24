import { accountsEnabled, hasDatabase } from "@/server/config";
import { db } from "@/server/db";
import { aiAvailable } from "@/server/ai";
import { agents, version } from "@/server/catalog";
import { route } from "@/server/route";

/** Says which features work. No configuration values, and no paid API calls. */
export const GET = route({ limit: ["health", 30] }, async () => {
  let database: "ok" | "off" | "error" = "off";
  if (hasDatabase()) {
    try {
      await db().$queryRaw`SELECT 1`;
      database = "ok";
    } catch {
      database = "error";
    }
  }
  return Response.json({ status: database === "error" ? "degraded" : "ok", version, agents: agents.length, features: { database, accounts: accountsEnabled(), sharedAi: aiAvailable() } }, { status: database === "error" ? 503 : 200 });
});
