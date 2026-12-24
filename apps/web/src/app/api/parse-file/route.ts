import { MAX_UPLOAD, readDocument } from "@/server/documents";
import { ApiError, route } from "@/server/route";

export const maxDuration = 30;

/** Reads one uploaded file and returns its text. Nothing is stored. */
export const POST = route({ limit: ["upload", 20], maxBytes: MAX_UPLOAD + 10_000 }, async ({ request, body }) => {
  const type = request.headers.get("content-type") || "";
  let form: FormData;
  try {
    form = await new Response(body, { headers: { "Content-Type": type } }).formData();
  } catch {
    throw new ApiError(400, "Send the file as a form upload.", "INVALID_INPUT");
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw new ApiError(400, "Choose a file.", "INVALID_INPUT");
  if (file.size > MAX_UPLOAD) throw new ApiError(413, "The file is larger than 4 MB.", "TOO_LARGE");
  return { text: await readDocument(new Uint8Array(await file.arrayBuffer()), file.name), fileName: file.name.slice(0, 200) };
});
