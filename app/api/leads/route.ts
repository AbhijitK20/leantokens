import { NextResponse } from "next/server";
import {
  checkRateLimit,
  getReportBySlug,
  insertLead,
  reportExists,
} from "@/lib/db";
import {
  buildReportUrl,
  sendLeadEmail,
  siteOrigin,
  type EmailIntent,
} from "@/lib/email";
import { rateLimitKey } from "@/lib/rate-limit";
import { flattenIssues, leadSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LEAD_LIMIT = 10;
const LEAD_WINDOW_SECONDS = 60 * 60;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Send the form as JSON." },
      { status: 400 },
    );
  }

  const parsed = leadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: flattenIssues(parsed.error)[0] ?? "Check the form and try again.",
      },
      { status: 400 },
    );
  }

  const lead = parsed.data;

  // Honeypot: bots fill every field, real people never see this one.
  if (lead.website && lead.website.trim().length > 0) {
    return NextResponse.json({ ok: true, emailSent: false });
  }

  try {
    const decision = await checkRateLimit(
      rateLimitKey("leads", request),
      LEAD_LIMIT,
      LEAD_WINDOW_SECONDS,
    );
    if (!decision.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "That's a lot of submissions in one hour. Try again a little later.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(decision.retryAfterSec) },
        },
      );
    }

    if (!(await reportExists(lead.slug))) {
      return NextResponse.json(
        { ok: false, error: "That report link has expired or doesn't exist." },
        { status: 404 },
      );
    }

    const report = await getReportBySlug(lead.slug);
    if (!report) {
      return NextResponse.json(
        { ok: false, error: "That report link has expired or doesn't exist." },
        { status: 404 },
      );
    }

    const wantsCall = lead.wantsCall || lead.intent === "capacity_call";
    await insertLead({
      slug: lead.slug,
      email: lead.email,
      company: lead.company?.trim() || undefined,
      role: lead.role?.trim() || undefined,
      spendBand: lead.spendBand,
      intent: lead.intent,
      wantsCall,
    });

    const email = await sendLeadEmail({
      to: lead.email,
      reportUrl: buildReportUrl(siteOrigin(request), lead.slug),
      totals: report.totals,
      intent: lead.intent as EmailIntent,
    });

    return NextResponse.json(
      {
        ok: true,
        emailSent: email.sent,
        emailStatus: email.sent
          ? "sent"
          : email.reason === "not_configured"
            ? "not_configured"
            : "provider_error",
      },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(
      "leads_route_error",
      error instanceof Error ? error.message : "unknown error",
    );
    return NextResponse.json(
      { ok: false, error: "Couldn't save your details just now. Please retry." },
      { status: 500 },
    );
  }
}
