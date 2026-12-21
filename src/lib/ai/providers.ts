import { AppError } from "../contracts/errors";
import { AiCompletionRequest, AiCompletionResult, AiProviderConfig } from "./types";

/** Strip any echoed secret key from upstream error snippets before surfacing or logging. */
function sanitizeUpstreamMessage(raw: string, apiKey: string): string {
  let text = raw.slice(0, 240);
  if (apiKey && text.includes(apiKey)) {
    text = text.replaceAll(apiKey, "[REDACTED]");
  }
  return text.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED]").replace(/sk-[0-9A-Za-z_-]{16,}/g, "[REDACTED]").replace(/gsk_[0-9A-Za-z_-]{16,}/g, "[REDACTED]");
}

function mapHttpError(
  status: number,
  providerLabel: string,
  bodyText: string,
  apiKey: string,
  envHint: string,
): AppError {
  const safeHint = sanitizeUpstreamMessage(bodyText, apiKey) || envHint;
  if (status === 429) {
    return new AppError({
      code: "RATE_LIMIT",
      status: 429,
      message: `${providerLabel} rate limit reached (HTTP 429).`,
      hint: safeHint,
    });
  }
  if (status === 401 || status === 403) {
    return new AppError({
      code: "AI_PROVIDER_ERROR",
      status,
      message: `${providerLabel} authentication failed (HTTP ${status}).`,
      hint: `Check ${envHint}.`,
    });
  }
  if (status === 400) {
    return new AppError({
      code: "VALIDATION_ERROR",
      status: 400,
      message: `${providerLabel} rejected the request (HTTP 400).`,
      hint: safeHint,
    });
  }
  // Preserve 500/502/503/504 (or other status) so orchestrator failover rules are exact.
  const preservedStatus = status >= 500 && status <= 504 ? status : 502;
  return new AppError({
    code: status === 504 ? "AI_TIMEOUT" : "AI_PROVIDER_ERROR",
    status: preservedStatus,
    message: `${providerLabel} returned HTTP ${status}.`,
    hint: safeHint,
  });
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  providerLabel: string,
  apiKey: string,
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
      hint: sanitizeUpstreamMessage(
        error instanceof Error ? error.message : "Check server network access.",
        apiKey,
      ),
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
    config.apiKey,
  );

  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    throw mapHttpError(
      res.status,
      "Google Gemini",
      bodyText,
      config.apiKey,
      "GEMINI_API_KEY and GEMINI_MODEL in .env.local",
    );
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

async function callOpenAiCompatible(
  config: AiProviderConfig,
  req: AiCompletionRequest,
  options: {
    url: string;
    label: string;
    envHint: string;
    includeResponseFormat: boolean;
    extraHeaders?: Record<string, string>;
    defaultMaxTokens?: number;
  },
): Promise<AiCompletionResult> {
  const started = Date.now();
  const payload: Record<string, unknown> = {
    model: config.model,
    temperature: req.temperature ?? 0.4,
    max_tokens: req.maxTokens ?? options.defaultMaxTokens ?? 8192,
    messages: [
      { role: "system", content: req.systemPrompt },
      { role: "user", content: req.userPrompt },
    ],
  };
  if (options.includeResponseFormat) {
    payload.response_format = { type: "json_object" };
  }

  const res = await fetchWithTimeout(
    options.url,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
        ...(options.extraHeaders ?? {}),
      },
      body: JSON.stringify(payload),
    },
    config.timeoutMs,
    options.label,
    config.apiKey,
  );

  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    throw mapHttpError(res.status, options.label, bodyText, config.apiKey, options.envHint);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const rawText = data.choices?.[0]?.message?.content ?? "";
  if (!rawText.trim()) {
    throw new AppError({
      code: "AI_OUTPUT_INVALID",
      status: 502,
      message: `${options.label} returned an empty response.`,
    });
  }

  return {
    rawText,
    provider: config.provider,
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
    config.apiKey,
  );

  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    throw mapHttpError(
      res.status,
      "Anthropic",
      bodyText,
      config.apiKey,
      "ANTHROPIC_API_KEY and ANTHROPIC_MODEL in .env.local",
    );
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
    case "groq":
      return callOpenAiCompatible(config, req, {
        url: "https://api.groq.com/openai/v1/chat/completions",
        label: "Groq",
        envHint: "GROQ_API_KEY and GROQ_MODEL in .env.local",
        includeResponseFormat: true,
        defaultMaxTokens: 8192,
      });
    case "openrouter":
      return callOpenAiCompatible(config, req, {
        url: "https://openrouter.ai/api/v1/chat/completions",
        label: "OpenRouter",
        envHint: "OPENROUTER_API_KEY and OPENROUTER_MODEL in .env.local",
        // Omit response_format so free OpenRouter models that lack strict json_object mode do not 400.
        includeResponseFormat: false,
        extraHeaders: {
          "HTTP-Referer": "https://teacher-ai-lyart.vercel.app",
          "X-Title": "TEACHER AI",
        },
        defaultMaxTokens: 8192,
      });
    case "openai":
      return callOpenAiCompatible(config, req, {
        url: "https://api.openai.com/v1/chat/completions",
        label: "OpenAI",
        envHint: "OPENAI_API_KEY and OPENAI_MODEL in .env.local",
        includeResponseFormat: true,
        defaultMaxTokens: 4096,
      });
    case "anthropic":
      return callAnthropic(config, req);
  }
}
