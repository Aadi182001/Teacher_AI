import { AppError } from "../contracts/errors";
import { AiProviderConfig, AiProviderName, AiPublicStatus } from "./types";

const DEFAULT_MODELS: Record<AiProviderName, string> = {
  gemini: "gemini-3.5-flash-lite",
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-sonnet-latest",
};

function readKey(provider: AiProviderName): string {
  switch (provider) {
    case "gemini":
      return (process.env.GEMINI_API_KEY ?? "").trim();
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
  if (raw === "gemini" || raw === "openai" || raw === "anthropic") {
    return raw;
  }
  return "auto";
}

function listConfiguredProviders(): AiProviderName[] {
  const candidates: AiProviderName[] = ["gemini", "openai", "anthropic"];
  return candidates.filter((p) => readKey(p).length > 0);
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

/** Resolve full server-side provider configuration (throws typed AI_NOT_CONFIGURED if missing). */
export function resolveAiProviderConfig(): AiProviderConfig {
  const status = getAiPublicStatus();
  if (!status.activeProvider) {
    const requested = status.mode !== "auto" ? ` (AI_PROVIDER=${status.mode})` : "";
    throw new AppError({
      code: "AI_NOT_CONFIGURED",
      status: 503,
      message: `No AI provider API key is configured on the server${requested}.`,
      hint: "Add GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY to .env.local and restart the dev server. You can still create, edit, validate, and export documents manually without an AI key.",
    });
  }

  return {
    provider: status.activeProvider,
    apiKey: readKey(status.activeProvider),
    model: readModel(status.activeProvider),
    timeoutMs: readTimeoutMs(),
  };
}
