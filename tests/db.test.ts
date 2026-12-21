import { beforeEach, describe, expect, it } from "vitest";

delete process.env.DATABASE_URL;
delete process.env.DAILY_LLM_BUDGET_USD;

import {
  HARD_DAILY_LLM_CAP_USD,
  checkRateLimit,
  dailyBudgetUsd,
  getLlmSpendForTests,
  getReportBySlug,
  insertLead,
  isDatabaseConfigured,
  reserveLlmBudget,
  resetMemoryStoreForTests,
  saveReport,
} from "@/lib/db";
import { runAudit } from "@/lib/engine";
import { DEMO_LINES } from "@/lib/sample";
import { resetMemoryRateLimits } from "@/lib/rate-limit";

describe("storage fallback and rate limiting", () => {
  beforeEach(async () => {
    await resetMemoryStoreForTests();
    resetMemoryRateLimits();
    delete process.env.DATABASE_URL;
    delete process.env.DAILY_LLM_BUDGET_USD;
  });

  it("uses the in-memory store locally and round-trips a public report", async () => {
    expect(isDatabaseConfigured()).toBe(false);
    const report = runAudit(DEMO_LINES);
    await saveReport("AbC123_-xy", report);
    const loaded = await getReportBySlug("AbC123_-xy");
    expect(loaded?.totals.currentMonthlyUsd).toBeCloseTo(
      report.totals.currentMonthlyUsd,
      10,
    );
    expect(loaded?.lines).toHaveLength(2);
    expect(await getReportBySlug("missingSlug")).toBeNull();
    expect(await getReportBySlug("../bad slug")).toBeNull();
  });

  it("stores a lead separately from the public report payload", async () => {
    const report = runAudit(DEMO_LINES);
    await saveReport("LeadTest12", report);
    const inserted = await insertLead({
      slug: "LeadTest12",
      email: "founder@example.com",
      company: "Acme",
      role: "CTO",
      spendBand: "500_5000",
      intent: "capacity_call",
      wantsCall: true,
    });
    expect(inserted.id).toBe("1");
    const publicPayload = await getReportBySlug("LeadTest12");
    expect(JSON.stringify(publicPayload)).not.toContain("founder@example.com");
    expect(JSON.stringify(publicPayload)).not.toContain("Acme");
  });

  it("enforces a hard daily LLM cap of $5 in $0.01 reservations", async () => {
    expect(dailyBudgetUsd()).toBe(HARD_DAILY_LLM_CAP_USD);
    const day = new Date("2026-12-21T12:00:00.000Z");
    for (let i = 0; i < 500; i += 1) {
      const result = await reserveLlmBudget(day);
      expect(result.allowed).toBe(true);
    }
    const blocked = await reserveLlmBudget(day);
    expect(blocked.allowed).toBe(false);
    expect(blocked.spentUsd).toBeCloseTo(5, 10);
    expect(blocked.remainingUsd).toBeCloseTo(0, 10);
    const spend = await getLlmSpendForTests(day);
    expect(spend?.requests).toBe(500);
    expect(spend?.reservedUsd).toBeCloseTo(5, 10);
  });

  it("never lets an env var raise the daily budget above $5", () => {
    process.env.DAILY_LLM_BUDGET_USD = "50";
    expect(dailyBudgetUsd()).toBe(5);
    process.env.DAILY_LLM_BUDGET_USD = "1.5";
    expect(dailyBudgetUsd()).toBe(1.5);
  });

  it("blocks a bucket after its fixed-window limit", async () => {
    const now = new Date("2026-12-21T12:00:00.000Z");
    expect((await checkRateLimit("test:ip", 2, 600, now)).allowed).toBe(true);
    expect((await checkRateLimit("test:ip", 2, 600, now)).allowed).toBe(true);
    const blocked = await checkRateLimit("test:ip", 2, 600, now);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
    const later = new Date("2026-12-21T12:15:00.000Z");
    expect((await checkRateLimit("test:ip", 2, 600, later)).allowed).toBe(true);
  });
});
