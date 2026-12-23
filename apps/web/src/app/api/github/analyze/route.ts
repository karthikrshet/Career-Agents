import { z } from "zod";
import { fetchGithubProfile, GithubError, scoreGithubProfile } from "../../../../../../../packages/github/profile.js";
import { secureFetch } from "../../../../../../../packages/security";
import { ApiError, route } from "@/server/route";

const STATUS: Record<string, number> = { NOT_FOUND: 404, BAD_INPUT: 400, RATE_LIMITED: 429, BAD_TOKEN: 400 };

export const POST = route({ limit: ["github", 10], body: z.object({ username: z.string().min(1, "Enter a GitHub username.").max(200), token: z.string().max(300).default("") }) }, async ({ body }) => {
  try {
    const fetchImpl = ((url: string, init?: RequestInit) => secureFetch(url, { ...init, allowedProvider: "github", timeout: 15_000 })) as typeof fetch;
    const profile = await fetchGithubProfile(body.username, { token: body.token || process.env.GITHUB_TOKEN || "", fetchImpl });
    return { profile, rating: scoreGithubProfile(profile), analyzedAt: new Date().toISOString() };
  } catch (err) {
    if (err instanceof GithubError) throw new ApiError(STATUS[err.code] || 502, err.message, err.code);
    throw err;
  }
});
