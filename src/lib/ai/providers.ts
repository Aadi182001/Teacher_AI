import { AppError } from "../contracts/errors";
import { AiCompletionRequest, AiCompletionResult, AiProviderConfig } from "./types";

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  providerLabel: string,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new AppError({
        code: "AI_TIMEOUT",
        status: 504,
        message: `${providerLabel} request timed out after ${Math.round(timeoutMs / 1000)} seconds.`,
        hint: "Try reducing the number of sections or lessons, or increase AI_TIMEOUT_MS in .env.local.",
      });
    }
    throw new AppError({
      code: "AI_PROVIDER_ERROR",
      status: 502,
      message: `Unable to reach ${providerLabel} API.`,
      hint: error instanceof Error ? error.message : "Check server network access.",
    });
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini(
  config: AiProviderConfig,
  req: AiCompletionRequest,
): Promise<AiCompletionResult> {
  const started = Date.now();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

  const res = await fetchWithTimeout(
    url,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: req.systemPrompt }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: req.userPrompt }],
          },
        ],
        generationConfig: {
          temperature: req.temperature ?? 0.4,
          maxOutputTokens: req.maxTokens ?? 8192,
          responseMimeType: "application/json",
        },
      }),
    },
    config.timeoutMs,
    "Google Gemini",
  );

  if (res.status === 429) {
    throw new AppError({
      code: "RATE_LIMIT",
      status: 429,
      message: "Google Gemini rate limit reached.",
      hint: "Wait a moment and retry your request.",
    });
  }

  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    throw new AppError({
      code: "AI_PROVIDER_ERROR",
      status: 502,
      message: `Google Gemini returned HTTP ${res.status}.`,
      hint: bodyText.slice(0, 240) || "Check GEMINI_API_KEY and GEMINI_MODEL in .env.local.",
    });
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const rawText =
    data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";

  if (!rawText.trim()) {
    throw new AppError({
      code: "AI_OUTPUT_INVALID",
      status: 502,
      message: "Google Gemini returned an empty response.",
    });
  }

  return {
    rawText,
    provider: "gemini",
    model: config.model,
    durationMs: Date.now() - started,
  };
}

async function callOpenAI(
  config: AiProviderConfig,
  req: AiCompletionRequest,
): Promise<AiCompletionResult> {
  const started = Date.now();
  const res = await fetchWithTimeout(
    "https://api.openai.com/v1/chat/completions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        temperature: req.temperature ?? 0.4,
        max_tokens: req.maxTokens ?? 4096,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: req.systemPrompt },
          { role: "user", content: req.userPrompt },
        ],
      }),
    },
    config.timeoutMs,
    "OpenAI",
  );

  if (res.status === 429) {
    throw new AppError({
      code: "RATE_LIMIT",
      status: 429,
      message: "OpenAI rate limit reached.",
      hint: "Wait a moment and retry your request.",
    });
  }

  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    throw new AppError({
      code: "AI_PROVIDER_ERROR",
      status: 502,
      message: `OpenAI returned HTTP ${res.status}.`,
      hint: bodyText.slice(0, 240) || "Check OPENAI_API_KEY and OPENAI_MODEL in .env.local.",
    });
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const rawText = data.choices?.[0]?.message?.content ?? "";
  if (!rawText.trim()) {
    throw new AppError({
      code: "AI_OUTPUT_INVALID",
      status: 502,
      message: "OpenAI returned an empty response.",
    });
  }

  return {
    rawText,
    provider: "openai",
    model: config.model,
    durationMs: Date.now() - started,
  };
}

async function callAnthropic(
  config: AiProviderConfig,
  req: AiCompletionRequest,
): Promise<AiCompletionResult> {
  const started = Date.now();
  const res = await fetchWithTimeout(
    "https://api.anthropic.com/v1/messages",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": config.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: req.maxTokens ?? 4096,
        temperature: req.temperature ?? 0.4,
        system: req.systemPrompt,
        messages: [{ role: "user", content: req.userPrompt }],
      }),
    },
    config.timeoutMs,
    "Anthropic",
  );

  if (res.status === 429) {
    throw new AppError({
      code: "RATE_LIMIT",
      status: 429,
      message: "Anthropic rate limit reached.",
      hint: "Wait a moment and retry your request.",
    });
  }

  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    throw new AppError({
      code: "AI_PROVIDER_ERROR",
      status: 502,
      message: `Anthropic returned HTTP ${res.status}.`,
      hint: bodyText.slice(0, 240) || "Check ANTHROPIC_API_KEY and ANTHROPIC_MODEL in .env.local.",
    });
  }

  const data = (await res.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };
  const rawText =
    data.content
      ?.filter((c) => c.type === "text")
      .map((c) => c.text ?? "")
      .join("") ?? "";

  if (!rawText.trim()) {
    throw new AppError({
      code: "AI_OUTPUT_INVALID",
      status: 502,
      message: "Anthropic returned an empty response.",
    });
  }

  return {
    rawText,
    provider: "anthropic",
    model: config.model,
    durationMs: Date.now() - started,
  };
}

/** Provider-independent server-side completion dispatcher. */
export async function invokeAiProvider(
  config: AiProviderConfig,
  req: AiCompletionRequest,
): Promise<AiCompletionResult> {
  switch (config.provider) {
    case "gemini":
      return callGemini(config, req);
    case "openai":
      return callOpenAI(config, req);
    case "anthropic":
      return callAnthropic(config, req);
  }
}
