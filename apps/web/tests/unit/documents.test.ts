import { PDFDocument, StandardFonts } from "pdf-lib";
import { describe, expect, test } from "vitest";
import { readDocument } from "@/server/documents";

const bytes = (text: string) => new TextEncoder().encode(text);

async function pdf(draw: { text: string; x: number; y: number }[][]) {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (const items of draw) {
    const page = document.addPage();
    for (const { text, x, y } of items) page.drawText(text, { x, y, size: 10, font });
  }
  return document.save();
}

describe("uploaded files", () => {
  test("PDF lines keep their order, gaps and bullets", async () => {
    const text = await readDocument(await pdf([[{ text: "Asha Rao", x: 50, y: 780 }, { text: "Backend Engineer, Example Bank", x: 50, y: 750 }, { text: "2021 - 2024", x: 450, y: 750 }, { text: "•", x: 60, y: 735 }, { text: "Built a ledger", x: 72, y: 735 }], [{ text: "Python, Go", x: 50, y: 780 }]]), "resume.pdf");
    expect(text.split("\n")).toEqual(["Asha Rao", "Backend Engineer, Example Bank 2021 - 2024", "• Built a ledger", "Python, Go"]);
  });
  test("a scan, a broken file and other types say what is wrong", async () => {
    await expect(readDocument(await pdf([[]]), "scan.pdf")).rejects.toThrow(/scan/);
    await expect(readDocument(bytes("%PDF-1.7 nothing here"), "a.pdf")).rejects.toThrow(/damaged/);
    await expect(readDocument(bytes("PK not a zip"), "a.docx")).rejects.toThrow(/Word/);
    await expect(readDocument(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 1]), "a.png")).rejects.toThrow(/cannot be read/);
    await expect(readDocument(new Uint8Array(), "a.txt")).rejects.toThrow(/empty/);
  });
});
