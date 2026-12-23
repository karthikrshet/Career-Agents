import { z } from "zod";
import { checkPosting } from "../../../../../../../packages/jobs/boards.js";
import { cached, jobsFetch } from "@/server/jobs";
import { preflight, route } from "@/server/route";

export const OPTIONS = preflight;

/** Says whether a posting is still listed on the company's own board. */
export const POST = route({ limit: ["job-check", 30], body: z.object({ url: z.url().max(2000) }) }, ({ body: { url } }) => cached(`check:${url}`, () => checkPosting(url, { fetchImpl: jobsFetch })));
