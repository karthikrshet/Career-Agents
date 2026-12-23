/** Reads uploaded files as text. */
import "server-only";
import JSZip from "jszip";
import { docxHtmlToText } from "../../../../packages/documents/text.js";
import { ApiError } from "./route";

export const MAX_UPLOAD = 4 * 1024 * 1024;
const MAX_TEXT = 200_000;

const unreadable = (message: string) => new ApiError(422, message, "UNREADABLE");

async function readPdf(bytes: Uint8Array): Promise<string> {
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: bytes });
  try {
    const result = await parser.getText({ last: 50 });
    return result.pages.map((page) => page.text).join("\n");
  } catch (err) {
    throw unreadable(/password/i.test((err as Error).name + (err as Error).message) ? "This PDF is protected by a password. Save a copy without one." : "This PDF is damaged and cannot be read.");
  } finally {
    await parser.destroy().catch(() => {});
  }
}

async function readDocx(bytes: Uint8Array): Promise<string> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(bytes);
  } catch {
    throw unreadable("This is not a valid Word file.");
  }
  // A small file can unpack to gigabytes, so the declared sizes are checked before it is read.
  const size = Object.values(zip.files).reduce((sum, file) => sum + ((file as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0), 0);
  if (size > 60 * 1024 * 1024 || !zip.file("word/document.xml")) throw unreadable("This Word file cannot be read. Save it again as .docx or PDF.");
  const { default: mammoth } = await import("mammoth");
  const { value } = await mammoth.convertToHtml({ buffer: Buffer.from(bytes) }, { externalFileAccess: false, convertImage: mammoth.images.imgElement(async () => ({ src: "" })) } as Parameters<typeof mammoth.convertToHtml>[1]);
  return docxHtmlToText(value);
}

const startsWith = (bytes: Uint8Array, text: string) => text.split("").every((char, index) => bytes[index] === char.charCodeAt(0));

/** The type is taken from the content. The name only separates text formats. */
export async function readDocument(bytes: Uint8Array, name: string): Promise<string> {
  if (bytes.length === 0) throw unreadable("The file is empty.");
  let text: string;
  if (startsWith(bytes, "%PDF")) text = await readPdf(bytes);
  else if (startsWith(bytes, "PK")) text = await readDocx(bytes);
  else if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw unreadable("Old .doc files cannot be read. Save it as .docx or PDF.");
  else {
    if (/\.(png|jpe?g|webp|gif|heic)$/i.test(name) || bytes.subarray(0, 4000).includes(0)) throw unreadable("This file type cannot be read. Use PDF, DOCX, TXT or Markdown.");
    text = new TextDecoder("utf-8").decode(bytes);
  }
  const clean = text.replace(/\u0000/g, "").trim();
  if (clean.length < 20) throw unreadable("No text was found. If this is a scan, export the original as PDF or DOCX.");
  return clean.slice(0, MAX_TEXT);
}
