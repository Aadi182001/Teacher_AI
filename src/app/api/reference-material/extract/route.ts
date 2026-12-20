import { NextRequest, NextResponse } from "next/server";
import JSZip from "jszip";
import { extractText, getDocumentProxy } from "unpdf";
import { handleApiError } from "@/lib/api/route-helpers";
import { AppError } from "@/lib/contracts/errors";
import { createId } from "@/lib/utils/id";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_EXTRACTED_CHARS = 12000;

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractTextFromDocxXml(xml: string): string {
  // Preserve paragraph breaks cleanly, then strip XML tags.
  const withBreaks = xml.replace(/<\/w:p>/g, "\n").replace(/<w:br[^>]*\/>/g, "\n");
  const stripped = withBreaks.replace(/<[^>]+>/g, "");
  return decodeXmlEntities(stripped)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        status: 400,
        message: "Please select a .pdf, .docx, or .txt reference file.",
      });
    }

    if (file.size === 0) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        status: 400,
        message: "The uploaded file is empty.",
      });
    }

    if (file.size > MAX_FILE_BYTES) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        status: 400,
        message: "Reference file exceeds the 5 MB limit.",
      });
    }

    const lowerName = file.name.toLowerCase();
    let fileType: "pdf" | "docx" | "txt";
    if (lowerName.endsWith(".txt")) {
      fileType = "txt";
    } else if (lowerName.endsWith(".docx")) {
      fileType = "docx";
    } else if (lowerName.endsWith(".pdf")) {
      fileType = "pdf";
    } else {
      throw new AppError({
        code: "VALIDATION_ERROR",
        status: 400,
        message: "Unsupported file format. Upload .pdf, .docx, or .txt only.",
      });
    }

    let extracted = "";
    const arrayBuffer = await file.arrayBuffer();

    if (fileType === "txt") {
      extracted = Buffer.from(arrayBuffer).toString("utf8").trim();
    } else if (fileType === "docx") {
      const zip = await JSZip.loadAsync(arrayBuffer);
      const docXmlFile = zip.file("word/document.xml");
      if (!docXmlFile) {
        throw new AppError({
          code: "VALIDATION_ERROR",
          status: 400,
          message: "Invalid DOCX file: word/document.xml was not found.",
        });
      }
      const xml = await docXmlFile.async("string");
      extracted = extractTextFromDocxXml(xml);
    } else {
      const pdf = await getDocumentProxy(new Uint8Array(arrayBuffer));
      const { text } = await extractText(pdf, { mergePages: true });
      extracted = (Array.isArray(text) ? text.join("\n\n") : text).trim();
    }

    if (!extracted) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        status: 400,
        message:
          "No readable text was found in this file. Scanned image-only PDFs are not OCR-supported yet.",
      });
    }

    const truncated = extracted.length > MAX_EXTRACTED_CHARS;
    const content = truncated ? extracted.slice(0, MAX_EXTRACTED_CHARS) : extracted;

    return NextResponse.json({
      file: {
        id: createId("ref"),
        fileName: file.name.slice(0, 200),
        fileType,
        charCount: content.length,
        truncated,
      },
      extractedText: content,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
