import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { extractJsonFromText } from "@/lib/ai/json-utils";
import {
  getAiPublicStatus,
  resolveAiProviderConfig,
  resolveAiProviderConfigs,
} from "@/lib/ai/config";
import {
  isFailoverEligibleError,
  runStructuredGeneration,
} from "@/lib/ai/orchestrator";
import { AiProviderConfig } from "@/lib/ai/types";
import { AppError } from "@/lib/contracts/errors";

const TEST_CHAIN: AiProviderConfig[] = [
  {
    provider: "gemini",
    apiKey: "AIzaFakeGeminiKeyValueForUnitTest1234567",
    model: "gemini-3.5-flash-lite",
    timeoutMs: 5000,
  },
  {
    provider: "groq",
    apiKey: "gsk_FakeGroqKeyValueForUnitTest1234567890",
    model: "llama-3.3-70b-versatile",
    timeoutMs: 5000,
  },
  {
    provider: "openrouter",
    apiKey: "sk-or-v1-FakeOpenRouterKeyForUnitTest1234",
    model: "meta-llama/llama-3.3-70b-instruct:free",
    timeoutMs: 5000,
  },
];

function geminiOk(content: string) {
  return new Response(
    JSON.stringify({ candidates: [{ content: { parts: [{ text: content }] } }] }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

function openAiCompatOk(content: string) {
  return new Response(
    JSON.stringify({ choices: [{ message: { content } }] }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

describe("AI orchestration & multi-provider failover", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("extracts JSON cleanly from raw text or markdown fences", () => {
    expect(extractJsonFromText('{"a": 1}')).toBe('{"a": 1}');
    expect(extractJsonFromText('Here is JSON:\n```json\n{"a": 2}\n```\nDone')).toBe('{"a": 2}');
    expect(extractJsonFromText('Prefix {"a": 3} suffix')).toBe('{"a": 3}');
  });

  it("throws typed AI_NOT_CONFIGURED when no provider key is present", () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.GROQ_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    process.env.AI_PROVIDER = "auto";

    expect(() => resolveAiProviderConfig()).toThrowError(/No AI provider API key/i);
  });

  it("resolves providers strictly in Gemini -> Groq -> OpenRouter priority order", () => {
    process.env.AI_PROVIDER = "auto";
    process.env.OPENROUTER_API_KEY = "sk-or-v1-test";
    process.env.GROQ_API_KEY = "gsk_test";
    process.env.GEMINI_API_KEY = "AIzaTest";
    process.env.GEMINI_MODEL = "gemini-3.5-flash-lite";
    process.env.GROQ_MODEL = "llama-3.3-70b-versatile";
    process.env.OPENROUTER_MODEL = "meta-llama/llama-3.3-70b-instruct:free";

    const configs = resolveAiProviderConfigs();
    expect(configs.map((c) => c.provider)).toEqual(["gemini", "groq", "openrouter"]);

    const status = getAiPublicStatus();
    expect(status.activeProvider).toBe("gemini");
    expect(status.configuredProviders).toEqual(["gemini", "groq", "openrouter"]);
    // Public status must never contain secrets
    const serialized = JSON.stringify(status);
    expect(serialized).not.toContain("AIzaTest");
    expect(serialized).not.toContain("gsk_test");
    expect(serialized).not.toContain("sk-or-v1-test");
  });

  it("uses Gemini primary and does not call Groq or OpenRouter when Gemini succeeds", async () => {
    const schema = z.object({ ok: z.boolean() });
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(geminiOk('{"ok": true}'));

    const output = await runStructuredGeneration({
      promptVersion: "failover-test",
      systemPrompt: "sys",
      userPrompt: "usr",
      schema,
      providerConfigs: TEST_CHAIN,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain("generativelanguage.googleapis.com");
    expect(output.data).toEqual({ ok: true });
    expect(output.meta.provider).toBe("gemini");
    expect(output.meta.model).toBe("gemini-3.5-flash-lite");
  });

  it("fails over from Gemini (429 / 500 / 502 / 503 / 504) to Groq", async () => {
    const schema = z.object({ source: z.string() });
    for (const statusCode of [429, 500, 502, 503, 504]) {
      vi.restoreAllMocks();
      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(new Response("upstream error", { status: statusCode }))
        .mockResolvedValueOnce(openAiCompatOk('{"source":"groq"}'));

      const output = await runStructuredGeneration({
        promptVersion: "failover-test",
        systemPrompt: "sys",
        userPrompt: "usr",
        schema,
        providerConfigs: TEST_CHAIN,
      });

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(String(fetchMock.mock.calls[1][0])).toContain("api.groq.com");
      expect(output.meta.provider).toBe("groq");
      expect(output.meta.model).toBe("llama-3.3-70b-versatile");
    }
  });

  it("fails over on Gemini timeout (AbortError) and Groq network error to OpenRouter", async () => {
    const schema = z.object({ source: z.string() });
    const abortErr = new Error("aborted");
    abortErr.name = "AbortError";

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(abortErr) // Gemini timeout
      .mockRejectedValueOnce(new TypeError("fetch failed")) // Groq network error
      .mockResolvedValueOnce(openAiCompatOk('{"source":"openrouter"}'));

    const output = await runStructuredGeneration({
      promptVersion: "failover-test",
      systemPrompt: "sys",
      userPrompt: "usr",
      schema,
      providerConfigs: TEST_CHAIN,
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(String(fetchMock.mock.calls[2][0])).toContain("openrouter.ai");
    // OpenRouter free models should omit response_format to prevent spurious HTTP 400s
    const orBody = JSON.parse(String((fetchMock.mock.calls[2][1] as RequestInit).body));
    expect(orBody.response_format).toBeUndefined();
    expect(output.meta.provider).toBe("openrouter");
    expect(output.meta.model).toBe("meta-llama/llama-3.3-70b-instruct:free");
  });

  it("does NOT fail over on HTTP 400, 401, or 403", async () => {
    const schema = z.object({ ok: z.boolean() });
    for (const statusCode of [400, 401, 403]) {
      vi.restoreAllMocks();
      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(new Response("client/auth error", { status: statusCode }));

      await expect(
        runStructuredGeneration({
          promptVersion: "failover-test",
          systemPrompt: "sys",
          userPrompt: "usr",
          schema,
          providerConfigs: TEST_CHAIN,
        }),
      ).rejects.toMatchObject({ status: statusCode });

      // Must stop at Gemini without calling Groq or OpenRouter
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  });

  it("reports all-provider failure honestly and redacts leaked API keys", async () => {
    const schema = z.object({ ok: z.boolean() });
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(`echo ${TEST_CHAIN[0].apiKey}`, { status: 503 }),
      )
      .mockResolvedValueOnce(
        new Response(`echo ${TEST_CHAIN[1].apiKey}`, { status: 429 }),
      )
      .mockResolvedValueOnce(
        new Response(`echo ${TEST_CHAIN[2].apiKey}`, { status: 502 }),
      );

    let caught: AppError | null = null;
    try {
      await runStructuredGeneration({
        promptVersion: "failover-test",
        systemPrompt: "sys",
        userPrompt: "usr",
        schema,
        providerConfigs: TEST_CHAIN,
      });
    } catch (err) {
      caught = err as AppError;
    }

    expect(caught).toBeInstanceOf(AppError);
    expect(caught?.message).toMatch(/All configured AI providers are temporarily unavailable/i);
    expect(caught?.details).toHaveLength(3);
    const serialized = JSON.stringify(caught?.toResponsePayload());
    expect(serialized).toContain("Gemini");
    expect(serialized).toContain("Groq");
    expect(serialized).toContain("OpenRouter");
    expect(serialized).not.toContain(TEST_CHAIN[0].apiKey);
    expect(serialized).not.toContain(TEST_CHAIN[1].apiKey);
    expect(serialized).not.toContain(TEST_CHAIN[2].apiKey);
  });

  it("applies exact same bounded repair retry to failover provider (Groq)", async () => {
    const schema = z.object({ title: z.string(), count: z.number() });
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("busy", { status: 503 })) // Gemini down
      .mockResolvedValueOnce(openAiCompatOk("not valid json {")) // Groq attempt 1 invalid
      .mockResolvedValueOnce(openAiCompatOk('{"title":"RepairedByGroq","count":5}')); // Groq repair

    const output = await runStructuredGeneration({
      promptVersion: "failover-test",
      systemPrompt: "sys",
      userPrompt: "usr",
      schema,
      providerConfigs: TEST_CHAIN,
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(output.data).toEqual({ title: "RepairedByGroq", count: 5 });
    expect(output.meta.provider).toBe("groq");
    expect(output.meta.retried).toBe(true);
  });

  it("performs one bounded repair retry and succeeds when second response matches schema", async () => {
    const schema = z.object({ title: z.string(), count: z.number() });
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(openAiCompatOk("not valid json {"))
      .mockResolvedValueOnce(openAiCompatOk('{"title":"Repaired","count":3}'));

    const output = await runStructuredGeneration({
      promptVersion: "test-v1",
      systemPrompt: "sys",
      userPrompt: "usr",
      schema,
      providerConfig: {
        provider: "openai",
        apiKey: "test-key",
        model: "gpt-4o-mini",
        timeoutMs: 10000,
      },
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(output.data).toEqual({ title: "Repaired", count: 3 });
    expect(output.meta.retried).toBe(true);
    expect(output.meta.promptVersion).toBe("test-v1");
  });

  it("throws AI_OUTPUT_INVALID after failing both initial and repair attempts", async () => {
    const schema = z.object({ title: z.string() });
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      return openAiCompatOk('{"wrong": 123}');
    });

    await expect(
      runStructuredGeneration({
        promptVersion: "test-v1",
        systemPrompt: "sys",
        userPrompt: "usr",
        schema,
        providerConfig: {
          provider: "openai",
          apiKey: "test-key",
          model: "gpt-4o-mini",
          timeoutMs: 10000,
        },
      }),
    ).rejects.toThrowError(/did not match the required document schema/i);
  });

  it("classifies failover eligibility accurately", () => {
    expect(isFailoverEligibleError(new AppError({ code: "RATE_LIMIT", status: 429, message: "rl" }))).toBe(true);
    expect(isFailoverEligibleError(new AppError({ code: "AI_TIMEOUT", status: 504, message: "to" }))).toBe(true);
    expect(isFailoverEligibleError(new AppError({ code: "AI_PROVIDER_ERROR", status: 503, message: "503" }))).toBe(true);
    expect(isFailoverEligibleError(new AppError({ code: "AI_PROVIDER_ERROR", status: 401, message: "401" }))).toBe(false);
    expect(isFailoverEligibleError(new AppError({ code: "AI_PROVIDER_ERROR", status: 403, message: "403" }))).toBe(false);
    expect(isFailoverEligibleError(new AppError({ code: "VALIDATION_ERROR", status: 400, message: "400" }))).toBe(false);
    expect(isFailoverEligibleError(new AppError({ code: "AI_OUTPUT_INVALID", status: 502, message: "bad" }))).toBe(false);
  });
});
