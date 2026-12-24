import { z } from "zod";
import { agents, publicAgent, searchAgents, version } from "@/server/catalog";
import { preflight, route } from "@/server/route";

const query = z.object({ q: z.string().max(200).default(""), division: z.string().max(60).default(""), limit: z.coerce.number().int().min(1).max(200).default(50), offset: z.coerce.number().int().min(0).default(0) });
const headers = { "Cache-Control": "public, max-age=300, s-maxage=3600", "Access-Control-Allow-Origin": "*" };

export const OPTIONS = preflight;

/** Public, read-only list of agents. */
export const GET = route({ query, limit: ["catalog", 120] }, ({ query: { q, division, limit, offset } }) => {
  const found = q.trim() ? searchAgents(q, { division, limit: agents.length }) : agents.filter((agent) => !division || agent.division === division);
  return Response.json({ version, total: found.length, agents: found.slice(offset, offset + limit).map(publicAgent) }, { headers });
});
