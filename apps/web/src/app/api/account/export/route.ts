import { db } from "@/server/db";
import { route } from "@/server/route";

/** Everything stored about the signed-in person, without password hashes and tokens. */
export const GET = route({ auth: "session", limit: ["account-export", 5] }, async ({ user }) => {
  const data = await db().user.findUnique({
    where: { id: user.id },
    include: {
      metrics: true, settings: true, resumeAnalyses: true, githubAnalyses: true, interviewSessions: true, jobApplications: true, copilotSessions: true, workflows: true, reports: true,
      accounts: { select: { provider: true, providerAccountId: true } },
      apiTokens: { select: { name: true, createdAt: true, lastUsedAt: true, expiresAt: true } },
    },
  });
  return new Response(JSON.stringify(data, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="career-agents-account.json"' } });
});
