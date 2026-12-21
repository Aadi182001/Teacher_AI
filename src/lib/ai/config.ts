import { AppError } from "../contracts/errors";
import { AiProviderConfig, AiProviderName, AiPublicStatus } from "./types";

/**
 * Automatic failover priority order (when AI_PROVIDER=auto):
 * 1. Google Gemini (Primary)
 * 2. Groq (Secondary)
 * 3. OpenRouter Free (Tertiary)
 * Legacy optional providers remain supported at the end if configured.
 */
const PROVIDER_PRIORITY: AiProviderName[] = [
  "gemini",
  "groq",
  "openrouter",
  "openai",
  "anthropic",
];

const DEFAULT_MODELS: Record<AiProviderName, string> = {
  gemini: "gemini-3.5-flash-lite",
  groq: "llama-3.3-70b-versatile",
  openrouter: "meta-llama/llama-3.3-70b-instruct:free",
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-sonnet-latest",
};

function readKey(provider: AiProviderName): string {
  switch (provider) {
    case "gemini":
      return (process.env.GEMINI_API_KEY ?? "").trim();
    case "groq":
      return (process.env.GROQ_API_KEY ?? "").trim();
    case "openrouter":
      return (process.env.OPENROUTER_API_KEY ?? "").trim();
    case "openai":
      return (process.env.OPENAI_API_KEY ?? "").trim();
    case "anthropic":
      return (process.env.ANTHROPIC_API_KEY ?? "").trim();
  }
}

function readModel(provider: AiProviderName): string {
  switch (provider) {
    case "gemini":
      return (process.env.GEMINI_MODEL ?? "").trim() || DEFAULT_MODELS.gemini;
    case "groq":
      return (process.env.GROQ_MODEL ?? "").trim() || DEFAULT_MODELS.groq;
    case "openrouter":
      return (process.env.OPENROUTER_MODEL ?? "").trim() || DEFAULT_MODELS.openrouter;
    case "openai":
      return (process.env.OPENAI_MODEL ?? "").trim() || DEFAULT_MODELS.openai;
    case "anthropic":
      return (process.env.ANTHROPIC_MODEL ?? "").trim() || DEFAULT_MODELS.anthropic;
  }
}

function readTimeoutMs(): number {
  const raw = Number(process.env.AI_TIMEOUT_MS);
  if (Number.isFinite(raw) && raw >= 5000 && raw <= 180000) {
    return Math.round(raw);
  }
  return 60000;
}

function readConfiguredMode(): "auto" | AiProviderName {
  const raw = (process.env.AI_PROVIDER ?? "auto").trim().toLowerCase();
  if (PROVIDER_PRIORITY.includes(raw as AiProviderName)) {
    return raw as AiProviderName;
  }
  return "auto";
}

function listConfiguredProviders(): AiProviderName[] {
  return PROVIDER_PRIORITY.filter((p) => readKey(p).length > 0);
}

/** Public, secret-free AI status suitable for sending to the browser UI. */
export function getAiPublicStatus(): AiPublicStatus {
  const mode = readConfiguredMode();
  const configuredProviders = listConfiguredProviders();

  let activeProvider: AiProviderName | null = null;
  if (mode === "auto") {
    activeProvider = configuredProviders[0] ?? null;
  } else if (configuredProviders.includes(mode)) {
    activeProvider = mode;
  }

  return {
    configured: activeProvider !== null,
    activeProvider,
    activeModel: activeProvider ? readModel(activeProvider) : null,
    configuredProviders,
    mode,
  };
}

/** Resolve ordered list of configured server-side providers for automatic failover. */
export function resolveAiProviderConfigs(): AiProviderConfig[] {
  const status = getAiPublicStatus();
  if (!status.activeProvider) {
    const requested = status.mode !== "auto" ? ` (AI_PROVIDER=${status.mode})` : "";
    throw new AppError({
      code: "AI_NOT_CONFIGURED",
      status: 503,
      message: `No AI provider API key is configured on the server${requested}.`,
      hint: "Add GEMINI_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY to .env.local and restart the dev server. You can still create, edit, validate, and export documents manually without an AI key.",
    });
  }

  const ordered =
    status.mode === "auto" ? status.configuredProviders : [status.activeProvider];
  const timeoutMs = readTimeoutMs();

  return ordered.map((provider) => ({
    provider,
    apiKey: readKey(provider),
    model: readModel(provider),
    timeoutMs,
  }));
}

/** Resolve the primary configured provider (kept for single-provider callers and tests). */
export function resolveAiProviderConfig(): AiProviderConfig {
  return resolveAiProviderConfigs()[0];
}
