import { z } from "zod";
import { runHealthCheck } from "../../../../../../../packages/ai-router/services/health";
import { route } from "@/server/route";

const body = z.object({ provider: z.string().max(40), apiKey: z.string().max(2000).default(""), baseUrl: z.string().max(2000).default(""), model: z.string().max(200).default("") });

/** Tries the person's own key. The site's keys are never used here. */
export const POST = route({ limit: ["provider-test", 15], body }, ({ body: { provider, apiKey, baseUrl, model } }) => runHealthCheck(provider, apiKey, baseUrl, model));
