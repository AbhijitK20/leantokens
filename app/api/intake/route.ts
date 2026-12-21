import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/db";
import { reserveLlmBudget, recordLlmUsage } from "@/lib/db";
import { callGeminiIntake } from "@/lib/intake";
import { rateLimitKey } from "@/lib/rate-limit";
import {
  flattenIssues,
  intakeRequestSchema,
  MAX_INTAKE_CHARS,
  MIN_INTAKE_CHARS,
} from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INTAKE_LIMIT = 6;
const INTAKE_WINDOW_SECONDS = 10 * 60;

function fallback(
  reason: string,
  message: string,
  status: number,
  extra: Record<string, unknown> = {},
) {
  return NextResponse.json(
    { ok: false, reason, fallback: "manual", message, ...extra },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fallback("bad_request", "Send the description as JSON.", 400);
  }

  const parsed = intakeRequestSchema.safeParse(body);
  if (!parsed.success) {
    const message =
      flattenIssues(parsed.error)[0] ??
      `Describe the workload in ${MIN_INTAKE_CHARS}–${MAX_INTAKE_CHARS} characters.`;
    return fallback("invalid_request", message, 400);
  }

  try {
    const decision = await checkRateLimit(
      rateLimitKey("intake", request),
      INTAKE_LIMIT,
      INTAKE_WINDOW_SECONDS,
    );
    if (!decision.allowed) {
      return fallback(
        "rate_limited",
        "That's several AI extractions in a row. Wait a couple of minutes, or use the manual form below — the cost engine is identical.",
        429,
        { retryAfterSec: decision.retryAfterSec },
      );
    }

    const budget = await reserveLlmBudget();
    if (!budget.allowed) {
      return fallback(
        "budget_exhausted",
        "Today's AI intake allowance is used up. The manual form below still works and runs the same deterministic cost engine.",
        503,
        { reset: "00:00 UTC" },
      );
    }

    const outcome = await callGeminiIntake(parsed.data.text);
    if (outcome.usage.inputTokens > 0 || outcome.usage.outputTokens > 0) {
      await recordLlmUsage(
        outcome.usage.inputTokens,
        outcome.usage.outputTokens,
      ).catch(() => undefined);
    }

    if (!outcome.ok) {
      const status =
        outcome.reason === "timeout"
          ? 504
          : outcome.reason === "invalid"
            ? 422
            : outcome.reason === "not_configured"
              ? 503
              : 502;
      return fallback(outcome.reason ?? "upstream", outcome.message ?? "Intake failed.", status);
    }

    return NextResponse.json(
      { ok: true, data: outcome.data },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(
      "intake_route_error",
      error instanceof Error ? error.message : "unknown error",
    );
    return fallback(
      "server_error",
      "The AI intake hit an unexpected error. Use the manual form below to continue.",
      500,
    );
  }
}
