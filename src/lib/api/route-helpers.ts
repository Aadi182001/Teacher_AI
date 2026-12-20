import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "@/lib/contracts/errors";

export function handleApiError(error: unknown) {
  if (error instanceof AppError) {
    return NextResponse.json(error.toResponsePayload(), { status: error.status });
  }

  if (error instanceof ZodError) {
    const details = error.issues
      .slice(0, 12)
      .map((i) => `${i.path.join(".") || "input"}: ${i.message}`);
    const appErr = new AppError({
      code: "VALIDATION_ERROR",
      status: 400,
      message: "Request validation failed. Please review the highlighted fields.",
      details,
    });
    return NextResponse.json(appErr.toResponsePayload(), { status: appErr.status });
  }

  if (error instanceof SyntaxError) {
    const appErr = new AppError({
      code: "VALIDATION_ERROR",
      status: 400,
      message: "Malformed JSON request body.",
    });
    return NextResponse.json(appErr.toResponsePayload(), { status: appErr.status });
  }

  console.error("[TEACHER AI API Error]", error);
  const appErr = new AppError({
    code: "UNKNOWN_ERROR",
    status: 500,
    message: "An unexpected server error occurred while processing your request.",
  });
  return NextResponse.json(appErr.toResponsePayload(), { status: appErr.status });
}
