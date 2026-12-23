import NextAuth from "next-auth";
import type { NextRequest } from "next/server";
import { authOptions } from "@/server/auth";
import { accountsEnabled } from "@/server/config";
import { enforceLimit } from "@/server/route";

type Segment = { params: Promise<{ nextauth: string[] }> };

async function handler(request: NextRequest, segment: Segment) {
  const { nextauth } = await segment.params;
  if (!accountsEnabled()) {
    // The page asks for the session on every load. "Signed out" is the right answer.
    if (nextauth[0] === "session" || nextauth[0] === "providers") return Response.json({});
    return Response.json({ error: "Accounts are not set up on this site.", code: "ACCOUNTS_OFF" }, { status: 503 });
  }
  if (request.method === "POST" && nextauth[0] === "callback") {
    try {
      enforceLimit(request, "sign-in", 10);
    } catch {
      return Response.json({ url: `${new URL(request.url).origin}/login?error=TooManyAttempts` }, { status: 429 });
    }
  }
  return NextAuth(request as never, { params: { nextauth } } as never, authOptions());
}

export { handler as GET, handler as POST };
