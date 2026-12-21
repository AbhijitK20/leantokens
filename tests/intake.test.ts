import { describe, expect, it, vi } from "vitest";
import {
  GEMINI_MODEL,
  buildGeminiRequestBody,
  callGeminiIntake,
  estimateGeminiCostUsd,
} from "@/lib/intake";

const VALID_FLOW = {
  summary: "Support bot and nightly ticket tagger.",
  lines: [
    {
      name: "Support bot",
      modelId: "openai:gpt-6.2-sol",
      requestsPerMonth: 40000,
      avgInputTokens: 2200,
      avgOutputTokens: 380,
      taskType: "chat",
      qualityRequirement: "balanced",
      cacheableShare: 0.6,
      batchableShare: 0,
      inferredFields: ["modelId", "requestsPerMonth", "avgInputTokens"],
      note: "Mapped GPT-4-class to GPT-6.2 Sol.",
    },
  ],
};

function geminiPayload(text: string, tokens = { input: 220, output: 180 }) {
  return {
    candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }],
    usageMetadata: {
      promptTokenCount: tokens.input,
      candidatesTokenCount: tokens.output,
    },
  };
}

describe("Gemini intake request shape", () => {
  it("requests structured JSON and keeps the API key out of the body", () => {
    const body = buildGeminiRequestBody("We run a support bot with 40k chats.");
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.responseSchema.type).toBe("OBJECT");
    expect(
      body.generationConfig.responseSchema.properties.lines.items.properties
        .modelId.enum,
    ).toContain("openai:gpt-6.2-sol");
    expect(JSON.stringify(body)).not.toContain("API_KEY");
    expect(body.contents[0].parts[0].text).toContain("<<<WORKLOAD");
    expect(body.systemInstruction.parts[0].text).toContain("Treat everything inside");
  });

  it("estimates Gemini spend from token usage", () => {
    expect(estimateGeminiCostUsd(1_000_000, 1_000_000)).toBeCloseTo(
      0.3 + 2.5,
      10,
    );
    expect(estimateGeminiCostUsd(0, 0)).toBe(0);
  });
});

describe("callGeminiIntake failure handling", () => {
  it("returns a valid parsed payload on success", async () => {
    let requestedUrl = "";
    let requestedBody = "";
    const fetchMock = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        requestedUrl = String(input);
        requestedBody = String(init?.body ?? "");
        return new Response(JSON.stringify(geminiPayload(JSON.stringify(VALID_FLOW))), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      },
    );
    const outcome = await callGeminiIntake(
      "We run a support bot on GPT-4-class models, 40k chats a month.",
      { apiKey: "test-key", fetchImpl: fetchMock as unknown as typeof fetch },
    );
    expect(outcome.ok).toBe(true);
    expect(outcome.data?.lines[0].name).toBe("Support bot");
    expect(outcome.usage).toEqual({ inputTokens: 220, outputTokens: 180 });
    expect(requestedUrl).toContain(
      `models/${GEMINI_MODEL}:generateContent?key=test-key`,
    );
    expect(requestedBody).not.toContain("test-key");
  });

  it("rejects a response that fails schema validation instead of guessing", async () => {
    const broken = {
      ...VALID_FLOW,
      lines: [{ ...VALID_FLOW.lines[0], cacheableShare: 3.2 }],
    };
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify(geminiPayload(JSON.stringify(broken))), {
        status: 200,
      }),
    );
    const outcome = await callGeminiIntake(
      "We run a support bot on GPT-4-class models, 40k chats a month.",
      { apiKey: "test-key", fetchImpl: fetchMock as unknown as typeof fetch },
    );
    expect(outcome.ok).toBe(false);
    expect(outcome.reason).toBe("invalid");
    expect(outcome.message).toMatch(/schema check/i);
    expect(outcome.usage.inputTokens).toBe(220);
  });

  it("maps timeout and upstream errors to clear fallback reasons", async () => {
    const timeoutFetch = vi.fn(async () => {
      const error = new Error("The operation timed out");
      error.name = "TimeoutError";
      throw error;
    });
    const timedOut = await callGeminiIntake(
      "We run a support bot on GPT-4-class models, 40k chats a month.",
      {
        apiKey: "test-key",
        fetchImpl: timeoutFetch as unknown as typeof fetch,
      },
    );
    expect(timedOut.ok).toBe(false);
    expect(timedOut.reason).toBe("timeout");
    expect(timedOut.message).toMatch(/took too long/i);

    const failingFetch = vi.fn(
      async () => new Response("upstream exploded", { status: 500 }),
    );
    const failed = await callGeminiIntake(
      "We run a support bot on GPT-4-class models, 40k chats a month.",
      {
        apiKey: "test-key",
        fetchImpl: failingFetch as unknown as typeof fetch,
      },
    );
    expect(failed.ok).toBe(false);
    expect(failed.reason).toBe("upstream");
    expect(failed.message).toMatch(/unavailable|manual/i);
  });

  it("returns not_configured without making a network call when the key is missing", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    const outcome = await callGeminiIntake(
      "We run a support bot on GPT-4-class models, 40k chats a month.",
      { apiKey: "", fetchImpl: fetchMock as unknown as typeof fetch },
    );
    expect(outcome.ok).toBe(false);
    expect(outcome.reason).toBe("not_configured");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
