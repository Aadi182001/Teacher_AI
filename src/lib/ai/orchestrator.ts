import { ZodType, ZodTypeDef } from "zod";
import { GenerationMeta } from "../contracts/common";
import { AppError } from "../contracts/errors";
import { resolveAiProviderConfigs } from "./config";
import { extractJsonFromText } from "./json-utils";
import { invokeAiProvider } from "./providers";
import { AI_PROVIDER_LABELS, AiProviderConfig } from "./types";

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
  /** Optional ordered failover chain override for unit testing. */
  providerConfigs?: AiProviderConfig[];
}

export interface StructuredGenerationOutput<T> {
  data: T;
  meta: GenerationMeta;
}

const FAILOVER_HTTP_STATUSES = new Set([429, 500, 502, 503, 504]);

/**
 * Only failover on transient availability/quota/network/timeout failures.
 * Never failover on invalid user input (400), authentication errors (401/403),
 * or missing configuration.
 */
export function isFailoverEligibleError(error: unknown): boolean {
  if (!(error instanceof AppError)) return true; // unexpected network/transport throw
  if (error.code === "VALIDATION_ERROR" || error.code === "AI_NOT_CONFIGURED") {
    return false;
  }
  if (error.status === 400 || error.status === 401 || error.status === 403) {
    return false;
  }
  if (error.code === "AI_TIMEOUT" || error.code === "RATE_LIMIT") {
    return true;
  }
  if (error.code === "AI_PROVIDER_ERROR" && FAILOVER_HTTP_STATUSES.has(error.status)) {
    return true;
  }
  return false;
}

/**
 * Shared AI orchestration pipeline with automatic multi-provider failover:
 * 1. Resolve ordered providers on the server (Gemini -> Groq -> OpenRouter in auto mode).
 * 2. Apply the EXACT same prompts, Zod schema, and max-1 bounded repair retry per provider.
 * 3. Fail over ONLY on timeout, network error, 429, 500, 502, 503, or 504.
 * 4. Record the actual provider and model that produced the valid output.
 * 5. Never expose API keys or substitute sample data if all providers fail.
 */
export async function runStructuredGeneration<T>(
  options: StructuredGenerationOptions<T>,
): Promise<StructuredGenerationOutput<T>> {
  const configs =
    options.providerConfigs ??
    (options.providerConfig ? [options.providerConfig] : resolveAiProviderConfigs());

  const overallStart = Date.now();
  const providerFailures: Array<{ label: string; reason: string; status: number }> = [];

  for (const config of configs) {
    let lastErrorDetails: string[] = [];
    let retried = false;
    let shouldTryNextProvider = false;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const prompt =
        attempt === 0
          ? options.userPrompt
          : `${options.userPrompt}\n\nIMPORTANT REPAIR INSTRUCTION:\nYour previous output failed strict JSON schema validation with these errors:\n${lastErrorDetails.map((d) => `- ${d}`).join("\n")}\nReturn ONLY valid JSON matching the exact schema. Do not include markdown fences or commentary.`;

      let result;
      try {
        result = await invokeAiProvider(config, {
          systemPrompt: options.systemPrompt,
          userPrompt: prompt,
          temperature: attempt === 0 ? options.temperature ?? 0.35 : 0.15,
          maxTokens: options.maxTokens,
        });
      } catch (err) {
        if (!isFailoverEligibleError(err)) {
          throw err;
        }
        const reason =
          err instanceof AppError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Network failure";
        const status = err instanceof AppError ? err.status : 502;
        providerFailures.push({
          label: AI_PROVIDER_LABELS[config.provider],
          reason,
          status,
        });
        shouldTryNextProvider = true;
        break;
      }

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

    if (shouldTryNextProvider) {
      continue;
    }

    // Schema validation failed after bounded repair retry — fail honestly without weakening validation.
    throw new AppError({
      code: "AI_OUTPUT_INVALID",
      status: 502,
      message: `${AI_PROVIDER_LABELS[config.provider]} returned output that did not match the required document schema after one repair retry.`,
      details: lastErrorDetails,
      hint: "Your form inputs are preserved. Try generating again or simplifying your setup.",
    });
  }

  // Every configured provider failed with a failover-eligible error.
  if (providerFailures.length === 1) {
    const only = providerFailures[0];
    throw new AppError({
      code: only.status === 429 ? "RATE_LIMIT" : only.status === 504 ? "AI_TIMEOUT" : "AI_PROVIDER_ERROR",
      status: only.status,
      message: only.reason,
      hint: "Your form inputs are preserved. Wait a moment and try again, or create a blank document manually.",
    });
  }

  const allRateLimited = providerFailures.every((f) => f.status === 429);
  const allTimedOut = providerFailures.every((f) => f.status === 504);

  throw new AppError({
    code: allRateLimited ? "RATE_LIMIT" : allTimedOut ? "AI_TIMEOUT" : "AI_PROVIDER_ERROR",
    status: allRateLimited ? 429 : allTimedOut ? 504 : 502,
    message: "All configured AI providers are temporarily unavailable.",
    details: providerFailures.map((f) => `${f.label}: ${f.reason}`),
    hint: "Your form inputs are preserved. Wait a moment and try again, or create a blank document manually.",
  });
}
