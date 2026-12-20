import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { extractJsonFromText } from "@/lib/ai/json-utils";
import { resolveAiProviderConfig } from "@/lib/ai/config";
import { runStructuredGeneration } from "@/lib/ai/orchestrator";

describe("AI orchestration helpers", () => {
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
    delete process.env.OPENAI_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    process.env.AI_PROVIDER = "auto";

    expect(() => resolveAiProviderConfig()).toThrowError(/No AI provider API key/i);
  });

  it("performs one bounded repair retry and succeeds when second response matches schema", async () => {
    const schema = z.object({ title: z.string(), count: z.number() });
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: "not valid json {" } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: '{"title":"Repaired","count":3}' } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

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
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '{"wrong": 123}' } }] }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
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
});
