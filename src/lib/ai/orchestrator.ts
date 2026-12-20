import { ZodType, ZodTypeDef } from "zod";
import { GenerationMeta } from "../contracts/common";
import { AppError } from "../contracts/errors";
import { resolveAiProviderConfig } from "./config";
import { extractJsonFromText } from "./json-utils";
import { invokeAiProvider } from "./providers";
import { AiProviderConfig } from "./types";

export interface StructuredGenerationOptions<T> {
  promptVersion: string;
  systemPrompt: string;
  userPrompt: string;
  schema: ZodType<T, ZodTypeDef, unknown>;
  referencesUsed?: string[];
  temperature?: number;
  maxTokens?: number;
  /** Optional dependency injection for unit testing without live HTTP calls. */
  providerConfig?: AiProviderConfig;
}

export interface StructuredGenerationOutput<T> {
  data: T;
  meta: GenerationMeta;
}

/**
 * Shared AI orchestration pipeline (PRD Section 10):
 * 1. Resolve configured provider on the server only.
 * 2. Call model with strict JSON instructions.
 * 3. Extract & parse JSON and validate against the module's Zod schema.
 * 4. Perform at most ONE bounded repair retry if JSON/schema validation fails.
 * 5. Return validated structured data + traceable generation metadata.
 */
export async function runStructuredGeneration<T>(
  options: StructuredGenerationOptions<T>,
): Promise<StructuredGenerationOutput<T>> {
  const config = options.providerConfig ?? resolveAiProviderConfig();
  const overallStart = Date.now();

  let lastErrorDetails: string[] = [];
  let retried = false;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const prompt =
      attempt === 0
        ? options.userPrompt
        : `${options.userPrompt}\n\nIMPORTANT REPAIR INSTRUCTION:\nYour previous output failed strict JSON schema validation with these errors:\n${lastErrorDetails.map((d) => `- ${d}`).join("\n")}\nReturn ONLY valid JSON matching the exact schema. Do not include markdown fences or commentary.`;

    const result = await invokeAiProvider(config, {
      systemPrompt: options.systemPrompt,
      userPrompt: prompt,
      temperature: attempt === 0 ? options.temperature ?? 0.35 : 0.15,
      maxTokens: options.maxTokens,
    });

    const jsonText = extractJsonFromText(result.rawText);
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch (parseErr) {
      lastErrorDetails = [
        `Invalid JSON syntax: ${parseErr instanceof Error ? parseErr.message : "parse error"}`,
      ];
      retried = attempt === 0;
      continue;
    }

    const validation = options.schema.safeParse(parsed);
    if (validation.success) {
      return {
        data: validation.data,
        meta: {
          provider: result.provider,
          model: result.model,
          promptVersion: options.promptVersion,
          generatedAt: new Date().toISOString(),
          durationMs: Date.now() - overallStart,
          retried: attempt > 0 || retried,
          referencesUsed: options.referencesUsed ?? [],
        },
      };
    }

    lastErrorDetails = validation.error.issues
      .slice(0, 12)
      .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`);
    retried = attempt === 0;
  }

  throw new AppError({
    code: "AI_OUTPUT_INVALID",
    status: 502,
    message: "The AI provider returned output that did not match the required document schema after one repair retry.",
    details: lastErrorDetails,
    hint: "Your form inputs are preserved. Try generating again, simplifying the blueprint, or switching models.",
  });
}
