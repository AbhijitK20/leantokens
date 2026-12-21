import { describe, expect, it } from "vitest";
import {
  MAX_LINES,
  flattenIssues,
  intakeResponseSchema,
  leadSchema,
  parseWorkload,
  parseIntakeJson,
  parseIntakeObject,
  workloadSchema,
} from "@/lib/validation";
import { MODELS } from "@/lib/models";
import { PROVIDERS } from "@/lib/types";

const validIntake = {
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
      inferredFields: [
        "modelId",
        "requestsPerMonth",
        "avgInputTokens",
        "avgOutputTokens",
        "cacheableShare",
        "batchableShare",
      ],
      note: "Mapped GPT-4-class to GPT-6.2 Sol and assumed 2.2k input tokens.",
    },
    {
      name: "Nightly ticket tagging",
      modelId: "openai:gpt-6-luna",
      requestsPerMonth: 200000,
      avgInputTokens: 700,
      avgOutputTokens: 60,
      taskType: "classification",
      qualityRequirement: "cheapest",
      cacheableShare: 0.2,
      batchableShare: 1,
      inferredFields: ["avgInputTokens", "avgOutputTokens", "cacheableShare"],
      note: "Nightly job can use batch pricing.",
    },
  ],
};

describe("LLM intake output validation", () => {
  it("accepts a valid structured intake response", () => {
    const parsed = parseIntakeObject(validIntake);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.lines).toHaveLength(2);
      expect(parsed.data.lines[1].batchableShare).toBe(1);
    }
  });

  it("rejects an unknown model id instead of guessing", () => {
    const broken = {
      ...validIntake,
      lines: [
        {
          ...validIntake.lines[0],
          modelId: "openai:gpt-4-class",
        },
      ],
    };
    const parsed = parseIntakeObject(broken);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.error).toMatch(/schema|model/i);
    }
  });

  it("rejects out-of-range shares and non-integer volumes", () => {
    const badShare = {
      ...validIntake,
      lines: [{ ...validIntake.lines[0], cacheableShare: 1.4 }],
    };
    expect(parseIntakeObject(badShare).ok).toBe(false);

    const badVolume = {
      ...validIntake,
      lines: [{ ...validIntake.lines[0], requestsPerMonth: 42.5 }],
    };
    expect(parseIntakeObject(badVolume).ok).toBe(false);
  });

  it("rejects empty or oversized line lists", () => {
    expect(parseIntakeObject({ ...validIntake, lines: [] }).ok).toBe(false);
    const many = Array.from({ length: 6 }, () => validIntake.lines[0]);
    expect(parseIntakeObject({ ...validIntake, lines: many }).ok).toBe(false);
  });

  it("parses JSON wrapped in a fenced block and rejects malformed output", () => {
    const fenced = parseIntakeJson(
      "```json\n" + JSON.stringify(validIntake) + "\n```",
    );
    expect(fenced.ok).toBe(true);

    const prose = parseIntakeJson("Sure! " + JSON.stringify(validIntake));
    expect(prose.ok).toBe(true);

    expect(parseIntakeJson("not json at all").ok).toBe(false);
    expect(parseIntakeJson("{\"summary\":").ok).toBe(false);
  });

  it("rejects inferred fields that are not real workload fields", () => {
    const broken = {
      ...validIntake,
      lines: [
        { ...validIntake.lines[0], inferredFields: ["madeUpField"] },
      ],
    };
    expect(parseIntakeObject(broken).ok).toBe(false);
  });
});

describe("workload input and lead schemas", () => {
  it("accepts 1–8 valid workload lines and strips client-only fields", () => {
    const parsed = parseWorkload({
      lines: [
        {
          name: " Support bot ",
          modelId: "anthropic:claude-sonnet-5.5",
          requestsPerMonth: 1200,
          avgInputTokens: 900,
          avgOutputTokens: 200,
          taskType: "rag",
          qualityRequirement: "balanced",
          cacheableShare: 0.25,
          batchableShare: 0,
          inferredFields: ["should be stripped"],
          note: "extra field",
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.lines[0].name).toBe("Support bot");
      expect("inferredFields" in parsed.lines[0]).toBe(false);
    }
  });

  it("rejects empty, oversized or invalid workload input", () => {
    expect(parseWorkload({ lines: [] }).ok).toBe(false);
    const line = validIntake.lines[1];
    const tooMany = Array.from({ length: MAX_LINES + 1 }, () => line);
    expect(parseWorkload({ lines: tooMany }).ok).toBe(false);
    expect(
      workloadSchema.safeParse({
        lines: [{ ...line, modelId: "unknown:model" }],
      }).success,
    ).toBe(false);
    expect(
      flattenIssues(
        workloadSchema.safeParse({
          lines: [{ ...line, requestsPerMonth: 0 }],
        }).error!,
      ).join(" "),
    ).toMatch(/At least 1 request/);
  });

  it("validates lead form fields and defaults", () => {
    const ok = leadSchema.safeParse({
      slug: "abcDEF12_9",
      email: "FOUNDER@Example.com ",
      intent: "report",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.email).toBe("founder@example.com");
      expect(ok.data.wantsCall).toBe(false);
    }
    expect(
      leadSchema.safeParse({ slug: "bad", email: "nope", intent: "report" })
        .success,
    ).toBe(false);
  });

  it("keeps the catalog at six providers with cited official sources", () => {
    expect(PROVIDERS).toHaveLength(6);
    expect(MODELS.length).toBeGreaterThanOrEqual(17);
    for (const model of MODELS) {
      expect(model.sourceUrl).toMatch(/^https:\/\//);
      expect(model.inputPerM).toBeGreaterThan(0);
      expect(model.outputPerM).toBeGreaterThan(0);
      if (model.supportsCache) {
        expect(model.cachedInputPerM).not.toBeNull();
        expect(model.cachedInputPerM ?? 99).toBeLessThan(model.inputPerM);
      }
      if (model.supportsBatch) {
        expect(model.batchDiscount).toBeGreaterThan(0);
      }
    }
    // DeepSeek publishes exactly two model tiers; do not invent a third.
    expect(MODELS.filter((m) => m.provider === "deepseek")).toHaveLength(2);
    // Some form of all six required providers must exist.
    for (const provider of PROVIDERS) {
      expect(MODELS.filter((m) => m.provider === provider).length).toBeGreaterThanOrEqual(2);
    }
  });

  it("has an intake schema export with at least one required line", () => {
    expect(intakeResponseSchema.safeParse(validIntake).success).toBe(true);
  });
});
