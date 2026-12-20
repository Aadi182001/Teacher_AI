import { NextResponse } from "next/server";
import { getAiPublicStatus } from "@/lib/ai/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const ai = getAiPublicStatus();
  return NextResponse.json({
    ok: true,
    service: "teacher-ai",
    version: "0.1.0",
    persistence: "none (temporary session mode — database postponed)",
    ai,
    timestamp: new Date().toISOString(),
  });
}
