import { z } from "zod";
import { secureFetch } from "../../../../../../../packages/security";
import { htmlToText } from "../../../../../../../packages/jobs/boards.js";
import { MAX_UPLOAD, readDocument } from "@/server/documents";
import { ApiError, route } from "@/server/route";

export const maxDuration = 30;

/** Reads a public file or page. Private and internal addresses are refused by secureFetch. */
export const POST = route({ limit: ["read-url", 10], body: z.object({ url: z.url({ protocol: /^https$/, message: "Enter an https link." }).max(2000) }) }, async ({ body }) => {
  const url = new URL(body.url);
  // Google Docs has a text export for documents shared with "anyone with the link".
  const googleDoc = url.hostname === "docs.google.com" && url.pathname.match(/^\/document\/d\/([\w-]+)/);
  const response = await secureFetch(googleDoc ? `https://docs.google.com/document/d/${googleDoc[1]}/export?format=txt` : url.href, { timeout: 15_000, maxResponseSize: MAX_UPLOAD });
  if (!response.ok) throw new ApiError(422, response.status === 401 || response.status === 403 ? "That link is not public." : `The link answered with status ${response.status}.`, "UNREADABLE");
  const bytes = new Uint8Array(await response.arrayBuffer());
  const name = decodeURIComponent(url.pathname.split("/").pop() || url.hostname).slice(0, 200);
  const type = response.headers.get("content-type") || "";
  const text = await readDocument(bytes, name);
  return { text: type.includes("html") ? htmlToText(text) : text, fileName: name };
});
