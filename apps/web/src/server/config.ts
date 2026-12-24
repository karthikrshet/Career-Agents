/** Reads the server's configuration. Every feature that needs a missing value turns itself off. */
import "server-only";

const value = (name: string) => process.env[name]?.trim() || "";
const PLACEHOLDER = /^(your-|sk-\.\.\.|sk-proj-\.\.\.|sk-ant-\.\.\.|h$|changeme)/i;
const secret = (name: string) => (PLACEHOLDER.test(value(name)) ? "" : value(name));

export const isProduction = process.env.NODE_ENV === "production";

export const databaseUrl = () => (/^(postgres(ql)?|prisma\+postgres):\/\//.test(value("DATABASE_URL")) ? value("DATABASE_URL") : "");
export const hasDatabase = () => Boolean(databaseUrl());

let developmentSecret = "";
/** Empty in production when it is not set, which turns accounts off rather than using a known secret. */
export function authSecret(): string {
  const configured = secret("NEXTAUTH_SECRET") || secret("AUTH_SECRET");
  if (configured || isProduction) return configured;
  developmentSecret ||= crypto.randomUUID() + crypto.randomUUID();
  return developmentSecret;
}

/** Accounts need a secret to sign sessions and a database to store users. */
export const accountsEnabled = () => Boolean(authSecret()) && hasDatabase();

export const oauthClient = (name: string) => {
  const id = secret(`${name}_CLIENT_ID`);
  const key = secret(`${name}_CLIENT_SECRET`);
  return id && key ? { clientId: id, clientSecret: key } : null;
};

export const emailConfig = () => {
  const key = secret("RESEND_API_KEY");
  const from = value("EMAIL_FROM");
  return key && from ? { key, from } : null;
};

export const siteUrl = () =>
  (value("NEXTAUTH_URL") || value("NEXT_PUBLIC_SITE_URL") || (value("VERCEL_PROJECT_PRODUCTION_URL") && `https://${value("VERCEL_PROJECT_PRODUCTION_URL")}`) || "http://localhost:3000").replace(/\/$/, "");

export const isAdminEmail = (email: string) =>
  value("ADMIN_EMAILS").toLowerCase().split(",").map((item) => item.trim()).filter(Boolean).includes(email.toLowerCase());

export const remoteRunner = () => value("JUDGE0_API_URL") || value("PISTON_API_URL");

/** Shown on the public pages when set. Otherwise people are sent to GitHub. */
export const contactEmail = () => {
  const email = value("CONTACT_EMAIL");
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
};
