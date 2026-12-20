import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api/route-helpers";
import { teacherResourceSchema } from "@/lib/contracts/resource";
import { exportPreferencesSchema } from "@/lib/contracts/settings";
import { generateResourceDocx } from "@/lib/export/docx-exporter";
import { buildExportFilename } from "@/lib/export/filename";

export const runtime = "nodejs";

const exportRequestSchema = z.object({
  resource: teacherResourceSchema,
  preferences: exportPreferencesSchema.optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { resource, preferences } = exportRequestSchema.parse(body);

    const buffer = await generateResourceDocx(resource, preferences);
    const filename = buildExportFilename(resource, "docx");

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
