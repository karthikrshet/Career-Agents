import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { Shell } from "@/components/layout/shell";
import { siteUrl } from "@/server/config";
import "./globals.css";

const title = "Career Agents: open source AI agents for your job search";
const description = "Check your resume, find live jobs, practise interviews and track applications with 167 specialist agents. Free, open source, and your data stays in your browser.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: title, template: "%s | Career Agents" },
  description,
  applicationName: "Career Agents",
  authors: [{ name: "Karthik Rajesh Shet", url: "https://github.com/karthikrshet" }],
  openGraph: { type: "website", siteName: "Career Agents", title, description, url: "/", images: [{ url: "/og.png", width: 1200, height: 630, alt: "Career Agents" }] },
  twitter: { card: "summary_large_image", title, description, creator: "@karthikrshet", images: ["/og.png"] },
  icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }, { url: "/icons/icon-32.png", sizes: "32x32", type: "image/png" }], apple: "/icons/icon-180.png" },
  manifest: "/manifest.webmanifest",
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
};

export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f8fafc" }, { color: "#05080f" }], colorScheme: "dark light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans">
        <Shell>{children}</Shell>
        <Toaster position="bottom-right" toastOptions={{ style: { background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", color: "hsl(var(--popover-foreground))" } }} />
      </body>
    </html>
  );
}
