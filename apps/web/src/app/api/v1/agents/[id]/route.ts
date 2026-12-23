import { agentPrompt, findAgent, publicAgent } from "@/server/catalog";
import { ApiError, route } from "@/server/route";

export const GET = route({ limit: ["catalog", 120] }, async ({ params }) => {
  const agent = findAgent(params.id);
  if (!agent) throw new ApiError(404, "There is no such agent.", "NOT_FOUND");
  return Response.json({ ...publicAgent(agent), prompt: await agentPrompt(agent) }, { headers: { "Cache-Control": "public, max-age=300, s-maxage=3600", "Access-Control-Allow-Origin": "*" } });
});
