import { describe, expect, it } from "vitest";
import {
  baselineMonthlyCost,
  effectivePerRequestCost,
  optimizeLine,
  runAudit,
} from "@/lib/engine";
import { getModel } from "@/lib/models";
import { DEMO_LINES } from "@/lib/sample";
import type { WorkloadLineInput } from "@/lib/types";

function line(overrides: Partial<WorkloadLineInput> = {}): WorkloadLineInput {
  return {
    id: "test-line",
    name: "Test line",
    modelId: "openai:gpt-6.3-astra",
    requestsPerMonth: 1000,
    avgInputTokens: 1000,
    avgOutputTokens: 500,
    taskType: "chat",
    qualityRequirement: "balanced",
    cacheableShare: 0,
    batchableShare: 0,
    ...overrides,
  };
}

describe("cost engine — baseline and model choice", () => {
  it("computes current monthly cost from input and output list prices", () => {
    const model = getModel("openai:gpt-6.3-astra");
    const cost = baselineMonthlyCost(model, line());
    // 1,000 requests × (1,000 × $8 + 500 × $40) / 1M = $28.00
    expect(cost).toBeCloseTo(28, 10);
  });

  it("picks the cheapest model that clears a balanced chat bar", () => {
    const result = optimizeLine(line(), 0);
    expect(result.recommendedModelId).toBe("mistral:mistral-5-flash");
    expect(result.currentMonthlyUsd).toBeCloseTo(28, 10);
    // Swap saving is always measured before caching/batch/routing.
    expect(result.levers.downgradeUsd).toBeCloseTo(28 - 0.51, 10);
  });

  it("does not downgrade below a frontier requirement; it upgrades instead", () => {
    const result = optimizeLine(
      line({
        modelId: "openai:gpt-6.2-sol",
        qualityRequirement: "frontier",
      }),
      0,
    );
    // Tie at $14/$14 is broken by catalog order: Anthropic Opus 5.5 before Gemini Carbon.
    expect(result.recommendedModelId).toBe("anthropic:claude-opus-5.5");
    expect(result.upgradeRequired).toBe(true);
    expect(result.levers.downgradeUsd).toBeCloseTo(-7, 10);
    expect(result.monthlySavingsUsd).toBeCloseTo(-7, 10);
    expect(result.levers.routingUsd).toBe(0);
  });

  it("keeps the current model when it is already the cheapest eligible option", () => {
    const result = optimizeLine(
      line({
        modelId: "mistral:mistral-5-nano",
        qualityRequirement: "cheapest",
        requestsPerMonth: 1000,
      }),
      0,
    );
    expect(result.recommendedModelId).toBe("mistral:mistral-5-nano");
    expect(result.currentMonthlyUsd).toBeCloseTo(0.255, 10);
    expect(result.monthlySavingsUsd).toBeCloseTo(0, 10);
    expect(result.levers.downgradeUsd).toBeCloseTo(0, 10);
  });
});

describe("cost engine — caching, batch and routing levers", () => {
  it("values caching at the recommended model's real cache-read price", () => {
    const result = optimizeLine(
      line({
        modelId: "anthropic:claude-opus-5.5",
        qualityRequirement: "frontier",
        cacheableShare: 0.5,
      }),
      0,
    );
    expect(result.recommendedModelId).toBe("anthropic:claude-opus-5.5");
    // 1M input tokens × 50% × ($4 − $0.20) = $1.90
    expect(result.levers.cachingUsd).toBeCloseTo(1.9, 10);
    expect(result.optimizedMonthlyUsd).toBeCloseTo(12.1, 10);
    expect(result.monthlySavingsUsd).toBeCloseTo(1.9, 10);
  });

  it("applies batch discount to the batchable share after caching", () => {
    const result = optimizeLine(
      line({
        modelId: "anthropic:claude-opus-5.5",
        qualityRequirement: "frontier",
        cacheableShare: 0.5,
        batchableShare: 0.4,
      }),
      0,
    );
    // After caching: $14 − $1.90 = $12.10; batch 50% off 40% of that = $2.42.
    expect(result.levers.batchUsd).toBeCloseTo(2.42, 10);
    expect(result.optimizedMonthlyUsd).toBeCloseTo(9.68, 10);
    expect(result.monthlySavingsUsd).toBeCloseTo(4.32, 10);
  });

  it("does not charge caching savings at the old model's rate after a downgrade", () => {
    const fromAstra = optimizeLine(
      line({ modelId: "openai:gpt-6.3-astra", cacheableShare: 0.5 }),
      0,
    );
    const alreadyFlash = optimizeLine(
      line({ modelId: "mistral:mistral-5-flash", cacheableShare: 0.5 }),
      0,
    );
    expect(fromAstra.recommendedModelId).toBe("mistral:mistral-5-flash");
    expect(alreadyFlash.recommendedModelId).toBe("mistral:mistral-5-flash");
    // 1M input tokens × 50% × ($0.21 − $0.025) = $0.0925 on either line.
    expect(fromAstra.levers.cachingUsd).toBeCloseTo(0.0925, 10);
    expect(fromAstra.levers.cachingUsd).toBeCloseTo(
      alreadyFlash.levers.cachingUsd,
      10,
    );
  });

  it("routes easy requests to a small model on the leftover traffic only", () => {
    const result = optimizeLine(
      line({
        cacheableShare: 0.2,
        batchableShare: 0.3,
      }),
      0,
    );
    expect(result.recommendedModelId).toBe("mistral:mistral-5-flash");
    expect(result.easyShare).toBe(0.25);
    expect(result.easyModelId).toBe("mistral:mistral-5-nano");
    expect(result.levers.routingUsd).toBeGreaterThan(0);
    const leverSum =
      result.levers.downgradeUsd +
      result.levers.cachingUsd +
      result.levers.batchUsd +
      result.levers.routingUsd;
    expect(leverSum).toBeCloseTo(result.monthlySavingsUsd, 10);
  });

  it("turns routing off for a frontier requirement", () => {
    const result = optimizeLine(
      line({
        modelId: "openai:gpt-6.3-astra",
        qualityRequirement: "frontier",
        cacheableShare: 0.2,
        batchableShare: 0.3,
      }),
      0,
    );
    expect(result.easyShare).toBe(0);
    expect(result.easyModelId).toBeNull();
    expect(result.levers.routingUsd).toBe(0);
  });

  it("ignores cache and batch discounts when a model does not support them", () => {
    const groq = getModel("groq:gpt-oss-120b");
    expect(groq.supportsCache).toBe(false);
    expect(groq.supportsBatch).toBe(false);
    const base = effectivePerRequestCost(
      groq,
      line({ modelId: groq.id, cacheableShare: 0.8, batchableShare: 1 }),
    );
    const plain = (1000 * groq.inputPerM + 500 * groq.outputPerM) / 1_000_000;
    expect(base).toBeCloseTo(plain, 12);
  });
});

describe("cost engine — no double counting and totals", () => {
  it("makes the four lever bars sum exactly to current minus optimized", () => {
    const lines: WorkloadLineInput[] = [
      ...DEMO_LINES,
      line({
        id: "code-line",
        modelId: "anthropic:claude-opus-5.5",
        taskType: "code",
        qualityRequirement: "balanced",
        cacheableShare: 0.4,
        batchableShare: 0.25,
      }),
      line({
        id: "rag-line",
        modelId: "deepseek:deepseek-v4-pro",
        taskType: "rag",
        qualityRequirement: "balanced",
        cacheableShare: 0.3,
        batchableShare: 0.2,
      }),
    ];
    const report = runAudit(lines, {
      now: new Date("2026-12-21T00:00:00.000Z"),
    });
    const leverSum =
      report.totals.levers.downgradeUsd +
      report.totals.levers.cachingUsd +
      report.totals.levers.batchUsd +
      report.totals.levers.routingUsd;
    expect(leverSum).toBeCloseTo(report.totals.monthlySavingsUsd, 10);
    expect(
      report.totals.currentMonthlyUsd - report.totals.optimizedMonthlyUsd,
    ).toBeCloseTo(report.totals.monthlySavingsUsd, 10);
    const lineOptimized = report.lines.reduce(
      (sum, item) => sum + item.optimizedMonthlyUsd,
      0,
    );
    expect(lineOptimized).toBeCloseTo(report.totals.optimizedMonthlyUsd, 10);
    expect(report.totals.annualSavingsUsd).toBeCloseTo(
      report.totals.monthlySavingsUsd * 12,
      10,
    );
  });

  it("computes Meterline's 20% on top of the optimized bill, never inside self-serve savings", () => {
    const report = runAudit(DEMO_LINES);
    const { totals } = report;
    expect(totals.bucket).toBe("high");
    expect(totals.meterline.discountRate).toBe(0.2);
    expect(totals.meterline.extraMonthlyUsd).toBeCloseTo(
      totals.optimizedMonthlyUsd * 0.2,
      10,
    );
    expect(totals.meterline.withMeterlineMonthlyUsd).toBeCloseTo(
      totals.optimizedMonthlyUsd * 0.8,
      10,
    );
    expect(totals.meterline.withMeterlineMonthlySavingsUsd).toBeCloseTo(
      totals.monthlySavingsUsd + totals.meterline.extraMonthlyUsd,
      10,
    );
    const leverSum =
      totals.levers.downgradeUsd +
      totals.levers.cachingUsd +
      totals.levers.batchUsd +
      totals.levers.routingUsd;
    // The 20% is not one of the four self-serve bars and not counted twice.
    expect(leverSum).toBeCloseTo(totals.monthlySavingsUsd, 10);
    expect(totals.monthlySavingsUsd).toBeLessThan(
      totals.meterline.withMeterlineMonthlySavingsUsd,
    );
  });

  it("marks honest low-savings outcomes instead of inventing savings", () => {
    const report = runAudit([
      line({
        modelId: "mistral:mistral-5-nano",
        qualityRequirement: "cheapest",
      }),
    ]);
    expect(report.totals.monthlySavingsUsd).toBeCloseTo(0, 10);
    expect(report.totals.bucket).toBe("low");
    expect(report.totals.annualSavingsUsd).toBeCloseTo(0, 10);
  });
});
