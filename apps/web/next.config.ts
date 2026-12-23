import path from "node:path";
import type { NextConfig } from "next";
import catalog from "../../career-agents.json";

const repository = path.join(import.meta.dirname, "..", "..");
const development = process.env.NODE_ENV === "development";

const contentSecurityPolicy = [
  "default-src 'self'",
  // Next.js writes inline scripts into each page. A nonce would stop pages from being served as static files.
  `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://avatars.githubusercontent.com https://lh3.googleusercontent.com https://media.licdn.com",
  "font-src 'self' data:",
  `connect-src 'self'${development ? " ws:" : ""}`,
  "worker-src 'self' blob:",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://github.com https://accounts.google.com https://www.linkedin.com https://login.microsoftonline.com",
  "frame-ancestors 'none'",
].join("; ");

const headers = {
  "Content-Security-Policy": contentSecurityPolicy,
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  // The voice interview uses the microphone.
  "Permissions-Policy": "camera=(), microphone=(self), geolocation=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};

// Code from the playground runs in these workers. They may evaluate code, but can only load the Python runtime.
const workerPolicy = "default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; connect-src 'self'";
const list = (values: Record<string, string>) => Object.entries(values).map(([key, value]) => ({ key, value }));

const moved: [string, string][] = [
  ["/home", "/"], ["/workflows", "/prephub"], ["/linkedin-ai", "/linkedin"], ["/credits", "/about"], ["/opensource", "/about"], ["/community", "/about"], ["/careers", "/about"], ["/contact", "/about"], ["/enterprise", "/about"], ["/pricing", "/"],
  ["/features", "/"], ["/demo", "/resume"], ["/templates", "/resume"], ["/guides", "/docs"], ["/help", "/docs"], ["/api/docs", "/docs"], ["/security", "/privacy"], ["/cookies", "/privacy"], ["/dpa", "/privacy"],
  ["/changelog", "https://github.com/karthikrshet/Career-Agents/releases"], ["/roadmap", "https://github.com/karthikrshet/Career-Agents/blob/main/ROADMAP.md"], ["/blog", "/about"], ["/blog/:slug", "/about"],
];

/** The agents' prompts are read when a request needs them, so the build has to be told about them. */
const prompts = [...new Set(catalog.agents.map((agent) => `../../${agent.filename.split("/")[0]}/*.md`))];

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  output: process.env.BUILD_STANDALONE === "true" ? "standalone" : undefined,
  // The app uses packages and data from the repository root.
  outputFileTracingRoot: repository,
  turbopack: { root: repository },
  outputFileTracingIncludes: { "/api/copilot": prompts, "/api/v1/agents/[id]": prompts },
  serverExternalPackages: ["mammoth", "docx", "@prisma/client", "@prisma/adapter-pg"],
  headers: async () => [
    { source: "/((?!workers/).*)", headers: list(headers) },
    { source: "/workers/:path*", headers: list({ "Content-Security-Policy": workerPolicy, "X-Content-Type-Options": "nosniff" }) },
    { source: "/pyodide/:path*", headers: list({ "Cache-Control": "public, max-age=604800" }) },
  ],
  redirects: async () => moved.map(([source, destination]) => ({ source, destination, permanent: false })),
};

export default config;
