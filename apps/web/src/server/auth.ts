import "server-only";
import type { NextAuthOptions, Profile } from "next-auth";
import type { OAuthConfig, Provider } from "next-auth/providers/index";
import CredentialsProvider from "next-auth/providers/credentials";
import GithubProvider from "next-auth/providers/github";
import GoogleProvider from "next-auth/providers/google";
import AzureADProvider from "next-auth/providers/azure-ad";
import { getServerSession } from "next-auth";
import { takeToken } from "../../../../packages/security";
import { accountsEnabled, authSecret, isAdminEmail, oauthClient } from "./config";
import { db } from "./db";
import { hashToken, verifyPassword } from "./passwords";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

const publicFields = { id: true, name: true, email: true, image: true } as const;

interface VerifiedProfile extends Profile {
  email_verified?: boolean | string;
  verified_email?: string;
}

/** Providers that have both their client id and secret set. */
export function oauthProviders(): Provider[] {
  const providers: Provider[] = [];
  const github = oauthClient("GITHUB");
  if (github) {
    const provider = GithubProvider({ ...github, authorization: { params: { scope: "read:user user:email" } } }) as OAuthConfig<Record<string, unknown>>;
    provider.userinfo = {
      url: "https://api.github.com/user",
      async request({ tokens }) {
        const headers = { Authorization: `Bearer ${tokens.access_token}`, Accept: "application/vnd.github+json", "User-Agent": "career-agents" };
        const [profile, emails] = await Promise.all([
          fetch("https://api.github.com/user", { headers }).then((res) => res.json()),
          fetch("https://api.github.com/user/emails", { headers }).then((res) => (res.ok ? res.json() : [])),
        ]);
        // GitHub accounts can carry addresses that were never confirmed.
        const verified = (emails as { email: string; primary: boolean; verified: boolean }[]).filter((item) => item.verified);
        const email = (verified.find((item) => item.primary) || verified[0])?.email;
        return { ...profile, email: email || null, email_verified: Boolean(email) };
      },
    };
    providers.push(provider as Provider);
  }
  const google = oauthClient("GOOGLE");
  if (google) providers.push(GoogleProvider(google));
  const linkedin = oauthClient("LINKEDIN");
  if (linkedin) {
    providers.push({
      id: "linkedin",
      name: "LinkedIn",
      type: "oauth",
      wellKnown: "https://www.linkedin.com/oauth/.well-known/openid-configuration",
      authorization: { params: { scope: "openid profile email" } },
      client: { token_endpoint_auth_method: "client_secret_post" },
      idToken: true,
      checks: ["state"],
      ...linkedin,
      profile: (profile: { sub: string; name: string; email: string; picture?: string }) => ({ id: profile.sub, name: profile.name, email: profile.email, image: profile.picture ?? null }),
    } as OAuthConfig<{ sub: string; name: string; email: string; picture?: string }>);
  }
  const azure = oauthClient("AZURE_AD");
  const tenantId = process.env.AZURE_AD_TENANT_ID?.trim();
  // In a shared tenant anyone can claim any address, so only a single tenant is accepted.
  if (azure && tenantId && !["common", "organizations", "consumers"].includes(tenantId)) providers.push(AzureADProvider({ ...azure, tenantId }));
  return providers;
}

const emailIsVerified = (provider: string, profile?: VerifiedProfile) => provider === "azure-ad" || profile?.email_verified === true || profile?.email_verified === "true";

/** Finds or creates the user for a provider account. Returns null when the address is not confirmed. */
export async function userForOAuth(provider: string, providerAccountId: string, input: { email?: string | null; name?: string | null; image?: string | null }, verified: boolean) {
  const linked = await db().account.findUnique({ where: { provider_providerAccountId: { provider, providerAccountId } }, include: { user: true } });
  if (linked) return linked.user;
  const email = input.email?.toLowerCase().trim();
  if (!email || !verified) return null;

  return db().$transaction(async (tx) => {
    let user = await tx.user.findUnique({ where: { email } });
    if (user && !user.emailVerified) {
      // Someone may have registered this address with a password without owning it. The provider
      // has proved who owns it now, so that password and its sessions must stop working.
      await tx.passwordCredential.deleteMany({ where: { userId: user.id } });
      await tx.apiToken.deleteMany({ where: { userId: user.id } });
      user = await tx.user.update({ where: { id: user.id }, data: { emailVerified: new Date(), sessionVersion: { increment: 1 } } });
    }
    user ??= await tx.user.create({
      data: { email, name: input.name || email.split("@")[0], image: input.image, emailVerified: new Date(), role: isAdminEmail(email) ? "ADMIN" : "USER", settings: { create: {} }, metrics: { create: {} } },
    });
    await tx.account.create({ data: { userId: user.id, type: "oauth", provider, providerAccountId } });
    return user;
  });
}

export function authOptions(): NextAuthOptions {
  return {
    secret: authSecret(),
    session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
    pages: { signIn: "/login", error: "/login" },
    providers: [
      CredentialsProvider({
        name: "Email",
        credentials: { email: { type: "email" }, password: { type: "password" } },
        async authorize(credentials) {
          const email = credentials?.email?.toLowerCase().trim();
          const password = credentials?.password;
          if (!email || !password || password.length > 200 || !accountsEnabled()) return null;
          if (!takeToken(`login:${email}`, 10, 15 * 60_000).allowed) throw new Error("TooManyAttempts");
          const user = await db().user.findUnique({ where: { email }, include: { password: true } });
          if (!(await verifyPassword(password, user?.password?.hash)) || !user) return null;
          return { id: user.id, name: user.name, email: user.email, image: user.image };
        },
      }),
      ...oauthProviders(),
    ],
    callbacks: {
      async signIn({ user, account, profile }) {
        if (!account || account.type === "credentials") return true;
        if (!accountsEnabled()) return false;
        const found = await userForOAuth(account.provider, account.providerAccountId, user, emailIsVerified(account.provider, profile));
        if (!found) return "/login?error=EmailNotVerified";
        user.id = found.id; // The session must carry our id, not the provider's.
        return true;
      },
      async jwt({ token, user }) {
        if (user) {
          token.sub = user.id;
          token.version = (await db().user.findUnique({ where: { id: user.id }, select: { sessionVersion: true } }))?.sessionVersion;
        }
        return token;
      },
      /** Reads the database every time, so a deleted account or a changed password ends the session at once. */
      async session({ session, token }) {
        const found = token.sub && accountsEnabled() ? await db().user.findUnique({ where: { id: token.sub }, select: { ...publicFields, sessionVersion: true } }) : null;
        if (!found || found.sessionVersion !== token.version) return { expires: session.expires };
        const { sessionVersion: _version, ...user } = found;
        return { ...session, user };
      },
    },
  };
}

/** The signed-in user, or null. */
export async function currentUser(): Promise<SessionUser | null> {
  if (!accountsEnabled()) return null;
  const session = await getServerSession(authOptions());
  return (session?.user as SessionUser | undefined) ?? null;
}

/** The owner of an extension token sent as "Authorization: Bearer ca_...". */
export async function tokenUser(request: Request): Promise<SessionUser | null> {
  const token = request.headers.get("authorization")?.match(/^Bearer (ca_[\w-]{43})$/)?.[1];
  if (!token || !accountsEnabled()) return null;
  const found = await db().apiToken.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: { select: publicFields } } });
  if (!found || found.expiresAt < new Date()) return null;
  if (!found.lastUsedAt || Date.now() - found.lastUsedAt.getTime() > 60_000) {
    await db().apiToken.updateMany({ where: { id: found.id }, data: { lastUsedAt: new Date() } });
  }
  return found.user;
}
