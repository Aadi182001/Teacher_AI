export type AiProviderName = "gemini" | "openai" | "anthropic";

export interface AiPublicStatus {
  configured: boolean;
  activeProvider: AiProviderName | null;
  activeModel: string | null;
  configuredProviders: AiProviderName[];
  mode: "auto" | AiProviderName;
}

export interface AiCompletionRequest {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
}

export interface AiCompletionResult {
  rawText: string;
  provider: AiProviderName;
  model: string;
  durationMs: number;
}

export interface AiProviderConfig {
  provider: AiProviderName;
  apiKey: string;
  model: string;
  timeoutMs: number;
}
