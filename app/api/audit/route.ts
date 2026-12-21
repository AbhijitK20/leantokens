import { NextResponse } from "next/server";
import { newReportSlug } from "@/lib/db";
import { saveReport, checkRateLimit } from "@/lib/db";
import { runAudit } from "@/lib/engine";
import { rateLimitKey } from "@/lib/rate-limit";
import { parseWorkload } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AUDIT_LIMIT = 60;
const AUDIT_WINDOW_SECONDS = 10 * 60;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Send the workload as JSON." },
      { status: 400 },
    );
  }

  const parsed = parseWorkload(body);
  if (!parsed.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: "Check the highlighted fields and try again.",
        errors: parsed.errors.slice(0, 8),
      },
      { status: 400 },
    );
  }

  try {
    const limit = await checkRateLimit(
      rateLimitKey("audit", request),
      AUDIT_LIMIT,
      AUDIT_WINDOW_SECONDS,
    );
    if (!limit.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: "Too many audits from this connection. Try again in a few minutes.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSec) },
        },
      );
    }

    const report = runAudit(parsed.lines);
    const slug = newReportSlug();
    await saveReport(slug, report);
    return NextResponse.json(
      { ok: true, slug, reportPath: `/r/${slug}`, report },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(
      "audit_route_error",
      error instanceof Error ? error.message : "unknown error",
    );
    return NextResponse.json(
      { ok: false, error: "Couldn't save the audit just now. Please try again." },
      { status: 500 },
    );
  }
}
